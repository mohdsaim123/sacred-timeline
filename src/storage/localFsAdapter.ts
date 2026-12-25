import { LifeDatabase, StorageStatus } from '../core/types';
import { MediaFolder, StorageAdapter, isDirectUrl, sanitizeFileName } from './types';
import { clearDirectoryHandle, loadDirectoryHandle, saveDirectoryHandle } from './indexedDbAdapter';

async function getSubDir(
  root: FileSystemDirectoryHandle,
  segments: string[],
  create: boolean
): Promise<FileSystemDirectoryHandle> {
  let curr = root;
  for (const seg of segments) {
    if (!seg) continue;
    curr = await curr.getDirectoryHandle(seg, { create });
  }
  return curr;
}

export class LocalFsAdapter implements StorageAdapter {
  mode = 'local-fs' as const;
  private dirHandle: FileSystemDirectoryHandle | null = null;
  private lastSyncedAt?: string;

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  getStatus(): StorageStatus {
    if (!this.dirHandle) {
      return {
        mode: 'local-fs',
        connected: false,
        label: 'Local Folder (Disconnected)',
        detail: 'Select a desktop or Google Drive Sync folder to bind files on disk.',
      };
    }
    return {
      mode: 'local-fs',
      connected: true,
      label: `Local Folder · ${this.dirHandle.name}`,
      detail: 'Writing life_database.json & streaming media from /media/.',
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  getFolderName(): string | null {
    return this.dirHandle?.name ?? null;
  }

  async connectWithPicker(): Promise<string> {
    if (!LocalFsAdapter.isSupported()) {
      throw new Error('Your browser does not support the File System Access API. Use Chrome, Edge, or Electron.');
    }
    const picker = (window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;
    const handle = await picker({ mode: 'readwrite' });
    this.dirHandle = handle;
    await saveDirectoryHandle(handle);

    // Ensure expected directory structure exists right away
    await getSubDir(handle, ['media', 'goal_assets'], true);
    await getSubDir(handle, ['media', 'film_rolls'], true);
    return handle.name;
  }

  async tryReconnectSaved(): Promise<boolean> {
    if (!LocalFsAdapter.isSupported()) return false;
    const saved = await loadDirectoryHandle();
    if (!saved) return false;
    const permCapable = saved as FileSystemDirectoryHandle & {
      queryPermission?: (opts: { mode: string }) => Promise<string>;
      requestPermission?: (opts: { mode: string }) => Promise<string>;
    };
    if (permCapable.queryPermission) {
      let perm = await permCapable.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && permCapable.requestPermission) {
        perm = await permCapable.requestPermission({ mode: 'readwrite' });
      }
      if (perm !== 'granted') return false;
    }
    this.dirHandle = saved;
    return true;
  }

  async disconnect(): Promise<void> {
    this.dirHandle = null;
    await clearDirectoryHandle();
  }

  async loadDatabase(): Promise<LifeDatabase | null> {
    if (!this.dirHandle) return null;
    try {
      const fileHandle = await this.dirHandle.getFileHandle('life_database.json', { create: false });
      const file = await fileHandle.getFile();
      const text = await file.text();
      return JSON.parse(text) as LifeDatabase;
    } catch {
      return null;
    }
  }

  async saveDatabase(db: LifeDatabase): Promise<void> {
    if (!this.dirHandle) throw new Error('No local folder connected.');
    const next = { ...db, updatedAt: new Date().toISOString() };
    const fileHandle = await this.dirHandle.getFileHandle('life_database.json', { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(next, null, 2));
    await writable.close();
    this.lastSyncedAt = next.updatedAt;
  }

  async saveMedia(folder: MediaFolder, fileName: string, blob: Blob): Promise<string> {
    if (!this.dirHandle) throw new Error('No local folder connected.');
    const segments = ['media', ...folder.split('/')];
    const dir = await getSubDir(this.dirHandle, segments, true);
    const safeName = `${Date.now()}_${sanitizeFileName(fileName)}`;
    const fileHandle = await dir.getFileHandle(safeName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return `fs:media/${folder}/${safeName}`;
  }

  async getMediaUrl(mediaKey: string): Promise<string | null> {
    if (isDirectUrl(mediaKey)) return mediaKey;
    if (!this.dirHandle || !mediaKey.startsWith('fs:')) return null;
    const relPath = mediaKey.slice(3);
    const parts = relPath.split('/').filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) return null;
    try {
      const dir = await getSubDir(this.dirHandle, parts, false);
      const fileHandle = await dir.getFileHandle(fileName, { create: false });
      const file = await fileHandle.getFile();
      return URL.createObjectURL(file);
    } catch {
      return null;
    }
  }

  async deleteMedia(mediaKey: string): Promise<void> {
    if (!this.dirHandle || !mediaKey.startsWith('fs:')) return;
    const relPath = mediaKey.slice(3);
    const parts = relPath.split('/').filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) return;
    try {
      const dir = await getSubDir(this.dirHandle, parts, false);
      await dir.removeEntry(fileName);
    } catch {
      // File may already be missing
    }
  }

  async clearAll(): Promise<void> {
    if (!this.dirHandle) return;
    try {
      await this.dirHandle.removeEntry('life_database.json');
    } catch {
      // Ignore if absent
    }
  }
}
