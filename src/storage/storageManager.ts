import { LifeDatabase, StorageMode, StorageStatus } from '../core/types';
import { IndexedDbAdapter } from './indexedDbAdapter';
import { LocalFsAdapter } from './localFsAdapter';
import { GoogleDriveAdapter } from './googleDriveAdapter';
import { MediaFolder, StorageAdapter, isDirectUrl } from './types';

export class StorageManager {
  public sandbox = new IndexedDbAdapter();
  public localFs = new LocalFsAdapter();
  public googleDrive = new GoogleDriveAdapter();

  private activeMode: StorageMode = 'sandbox';
  private urlCache = new Map<string, string>();

  getActiveAdapter(): StorageAdapter {
    if (this.activeMode === 'local-fs' && this.localFs.getStatus().connected) {
      return this.localFs;
    }
    if (this.activeMode === 'google-drive' && this.googleDrive.getStatus().connected) {
      return this.googleDrive;
    }
    return this.sandbox;
  }

  getMode(): StorageMode {
    return this.activeMode;
  }

  getStatus(): StorageStatus {
    return this.getActiveAdapter().getStatus();
  }

  setMode(mode: StorageMode): void {
    this.activeMode = mode;
    this.revokeObjectUrls();
  }

  async loadDatabase(): Promise<LifeDatabase | null> {
    return this.getActiveAdapter().loadDatabase();
  }

  async saveDatabase(db: LifeDatabase): Promise<void> {
    return this.getActiveAdapter().saveDatabase(db);
  }

  async saveMedia(folder: MediaFolder, fileName: string, blob: Blob): Promise<string> {
    const key = await this.getActiveAdapter().saveMedia(folder, fileName, blob);
    const localUrl = URL.createObjectURL(blob);
    this.urlCache.set(key, localUrl);
    return key;
  }

  async resolveMediaUrl(mediaKey: string | undefined): Promise<string | null> {
    if (!mediaKey) return null;
    if (isDirectUrl(mediaKey)) return mediaKey;
    const cached = this.urlCache.get(mediaKey);
    if (cached) return cached;

    let url: string | null = null;
    if (mediaKey.startsWith('idb:')) {
      url = await this.sandbox.getMediaUrl(mediaKey);
    } else if (mediaKey.startsWith('fs:')) {
      url = await this.localFs.getMediaUrl(mediaKey);
    } else if (mediaKey.startsWith('gdrive:')) {
      url = await this.googleDrive.getMediaUrl(mediaKey);
    } else {
      url = await this.getActiveAdapter().getMediaUrl(mediaKey);
    }

    if (url && !isDirectUrl(mediaKey)) {
      this.urlCache.set(mediaKey, url);
    }
    return url;
  }

  async deleteMedia(mediaKey: string): Promise<void> {
    const cached = this.urlCache.get(mediaKey);
    if (cached && cached.startsWith('blob:')) {
      URL.revokeObjectURL(cached);
      this.urlCache.delete(mediaKey);
    }
    await this.getActiveAdapter().deleteMedia(mediaKey);
  }

  async clearActiveDatabase(): Promise<void> {
    this.revokeObjectUrls();
    await this.getActiveAdapter().clearAll();
  }

  revokeObjectUrls(): void {
    for (const url of this.urlCache.values()) {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    }
    this.urlCache.clear();
  }
}

export const storageManager = new StorageManager();
