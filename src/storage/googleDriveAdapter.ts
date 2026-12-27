import { LifeDatabase, StorageStatus } from '../core/types';
import { MediaFolder, StorageAdapter, isDirectUrl, sanitizeFileName } from './types';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const VAULT_FOLDER_NAME = 'SacredTimeline_Vault';
const CLIENT_ID_STORAGE_KEY = 'sacred_timeline_google_client_id';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector('script[data-gis="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services script.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.setAttribute('data-gis', 'true');
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services script.'));
    document.head.appendChild(script);
  });
}

export class GoogleDriveAdapter implements StorageAdapter {
  mode = 'google-drive' as const;
  // Access token strictly kept in memory (never localStorage / sessionStorage)
  private accessToken: string | null = null;
  private clientId: string = '';
  private vaultFolderId: string | null = null;
  private folderCache = new Map<string, string>();
  private dbFileId: string | null = null;
  private lastSyncedAt?: string;

  constructor() {
    try {
      this.clientId = localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '';
    } catch {
      this.clientId = '';
    }
  }

  getClientId(): string {
    return this.clientId;
  }

  setClientId(id: string): void {
    this.clientId = id.trim();
    try {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, this.clientId);
    } catch {
      // Ignore storage failures
    }
  }

  getStatus(): StorageStatus {
    return {
      mode: 'google-drive',
      connected: Boolean(this.accessToken),
      label: this.accessToken ? 'Google Drive Vault' : 'Google Drive (Signed Out)',
      detail: this.accessToken
        ? `Synced directly with ${VAULT_FOLDER_NAME} in your Google Drive.`
        : 'Paste your Google Cloud OAuth Client ID and sign in to sync your vault.',
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  async connect(clientId?: string): Promise<void> {
    if (clientId) this.setClientId(clientId);
    if (!this.clientId) {
      throw new Error('Please paste your Google Cloud OAuth Client ID first.');
    }
    await loadGisScript();
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) throw new Error('Google Identity Services failed to initialize.');

    const token = await new Promise<string>((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: this.clientId,
        scope: DRIVE_SCOPE,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(new Error(resp.error || 'Google sign-in was cancelled or denied.'));
            return;
          }
          resolve(resp.access_token);
        },
      });
      client.requestAccessToken({ prompt: 'consent' });
    });

    this.accessToken = token;
    this.folderCache.clear();
    this.vaultFolderId = await this.findOrCreateFolder(VAULT_FOLDER_NAME, 'root');
    this.folderCache.set('root', this.vaultFolderId);
    await this.ensureSubfolder('media/goal_assets');
    await this.ensureSubfolder('media/film_rolls');
  }

  disconnect(): void {
    if (this.accessToken && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(this.accessToken);
    }
    this.accessToken = null;
    this.vaultFolderId = null;
    this.dbFileId = null;
    this.folderCache.clear();
  }

  private authHeaders(): Record<string, string> {
    if (!this.accessToken) throw new Error('Google Drive session expired. Please reconnect.');
    return { Authorization: `Bearer ${this.accessToken}` };
  }

  private async findOrCreateFolder(name: string, parentId: string): Promise<string> {
    const escapedName = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const q = encodeURIComponent(
      `name='${escapedName}' and mimeType='application/vnd.google-apps.folder' and '${parentId}' in parents and trashed=false`
    );
    const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
      headers: this.authHeaders(),
    });
    if (!searchRes.ok) throw new Error(`Drive search failed (${searchRes.status}).`);
    const data = await searchRes.json();
    if (data.files && data.files.length > 0) return data.files[0].id;

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        ...this.authHeaders(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [parentId],
      }),
    });
    if (!createRes.ok) throw new Error(`Could not create Drive folder "${name}".`);
    const created = await createRes.json();
    return created.id;
  }

  private async ensureSubfolder(relPath: string): Promise<string> {
    if (!this.vaultFolderId) {
      this.vaultFolderId = await this.findOrCreateFolder(VAULT_FOLDER_NAME, 'root');
    }
    const parts = relPath.split('/').filter(Boolean);
    let currentPath = '';
    let parentId = this.vaultFolderId;
    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const cached = this.folderCache.get(currentPath);
      if (cached) {
        parentId = cached;
        continue;
      }
      const nextId = await this.findOrCreateFolder(part, parentId);
      this.folderCache.set(currentPath, nextId);
      parentId = nextId;
    }
    return parentId;
  }

  async loadDatabase(): Promise<LifeDatabase | null> {
    if (!this.accessToken) return null;
    if (!this.vaultFolderId) {
      this.vaultFolderId = await this.findOrCreateFolder(VAULT_FOLDER_NAME, 'root');
    }
    const q = encodeURIComponent(
      `name='life_database.json' and '${this.vaultFolderId}' in parents and trashed=false`
    );
    const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`, {
      headers: this.authHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.files?.length) return null;
    this.dbFileId = data.files[0].id;
    const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${this.dbFileId}?alt=media`, {
      headers: this.authHeaders(),
    });
    if (!fileRes.ok) return null;
    return (await fileRes.json()) as LifeDatabase;
  }

  async saveDatabase(db: LifeDatabase): Promise<void> {
    if (!this.accessToken) throw new Error('Google Drive is not connected.');
    if (!this.vaultFolderId) {
      this.vaultFolderId = await this.findOrCreateFolder(VAULT_FOLDER_NAME, 'root');
    }
    const next = { ...db, updatedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(next, null, 2)], { type: 'application/json' });

    if (!this.dbFileId) {
      const form = new FormData();
      form.append(
        'metadata',
        new Blob(
          [
            JSON.stringify({
              name: 'life_database.json',
              mimeType: 'application/json',
              parents: [this.vaultFolderId],
            }),
          ],
          { type: 'application/json' }
        )
      );
      form.append('file', blob);
      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: this.authHeaders(),
        body: form,
      });
      if (!res.ok) throw new Error('Failed to create life_database.json on Google Drive.');
      const created = await res.json();
      this.dbFileId = created.id;
    } else {
      const res = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${this.dbFileId}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            ...this.authHeaders(),
            'Content-Type': 'application/json',
          },
          body: blob,
        }
      );
      if (!res.ok) throw new Error('Failed to update life_database.json on Google Drive.');
    }
    this.lastSyncedAt = next.updatedAt;
  }

  async saveMedia(folder: MediaFolder, fileName: string, blob: Blob): Promise<string> {
    if (!this.accessToken) throw new Error('Google Drive is not connected.');
    const folderId = await this.ensureSubfolder(`media/${folder}`);
    const safeName = `${Date.now()}_${sanitizeFileName(fileName)}`;

    const form = new FormData();
    form.append(
      'metadata',
      new Blob(
        [
          JSON.stringify({
            name: safeName,
            parents: [folderId],
          }),
        ],
        { type: 'application/json' }
      )
    );
    form.append('file', blob);

    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST',
      headers: this.authHeaders(),
      body: form,
    });
    if (!res.ok) throw new Error(`Drive upload failed for ${fileName}.`);
    const created = await res.json();
    return `gdrive:${created.id}`;
  }

  async getMediaUrl(mediaKey: string): Promise<string | null> {
    if (isDirectUrl(mediaKey)) return mediaKey;
    if (!this.accessToken || !mediaKey.startsWith('gdrive:')) return null;
    const fileId = mediaKey.slice(7);
    try {
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: this.authHeaders(),
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  async deleteMedia(mediaKey: string): Promise<void> {
    if (!this.accessToken || !mediaKey.startsWith('gdrive:')) return;
    const fileId = mediaKey.slice(7);
    await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: 'DELETE',
      headers: this.authHeaders(),
    });
  }

  async clearAll(): Promise<void> {
    if (!this.accessToken || !this.dbFileId) return;
    await fetch(`https://www.googleapis.com/drive/v3/files/${this.dbFileId}`, {
      method: 'DELETE',
      headers: this.authHeaders(),
    });
    this.dbFileId = null;
  }
}
