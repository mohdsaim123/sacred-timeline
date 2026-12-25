import { LifeDatabase, StorageStatus } from '../core/types';
import { MediaFolder, StorageAdapter, isDirectUrl, sanitizeFileName } from './types';

const DB_NAME = 'sacred_timeline_sandbox_v1';
const DB_VERSION = 1;
const STORE_META = 'meta';
const STORE_MEDIA = 'media';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        db.createObjectStore(STORE_MEDIA);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export class IndexedDbAdapter implements StorageAdapter {
  mode = 'sandbox' as const;
  private lastSyncedAt?: string;

  getStatus(): StorageStatus {
    return {
      mode: 'sandbox',
      connected: true,
      label: 'Preview Sandbox',
      detail: 'Temporary IndexedDB storage · connect a local folder or Google Drive for permanent sync.',
      lastSyncedAt: this.lastSyncedAt,
    };
  }

  async loadDatabase(): Promise<LifeDatabase | null> {
    const data = await idbGet<LifeDatabase>(STORE_META, 'life_database');
    return data ?? null;
  }

  async saveDatabase(db: LifeDatabase): Promise<void> {
    const next = { ...db, updatedAt: new Date().toISOString() };
    await idbSet(STORE_META, 'life_database', next);
    this.lastSyncedAt = next.updatedAt;
  }

  async saveMedia(folder: MediaFolder, fileName: string, blob: Blob): Promise<string> {
    const key = `idb:${folder}/${Date.now()}_${sanitizeFileName(fileName)}`;
    await idbSet(STORE_MEDIA, key, blob);
    return key;
  }

  async getMediaUrl(mediaKey: string): Promise<string | null> {
    if (isDirectUrl(mediaKey)) return mediaKey;
    const blob = await idbGet<Blob>(STORE_MEDIA, mediaKey);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  }

  async deleteMedia(mediaKey: string): Promise<void> {
    if (!mediaKey.startsWith('idb:')) return;
    await idbDelete(STORE_MEDIA, mediaKey);
  }

  async clearAll(): Promise<void> {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_MEDIA], 'readwrite');
      tx.objectStore(STORE_META).delete('life_database');
      tx.objectStore(STORE_MEDIA).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  await idbSet(STORE_META, 'local_dir_handle', handle);
}

export async function loadDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  const handle = await idbGet<FileSystemDirectoryHandle>(STORE_META, 'local_dir_handle');
  return handle ?? null;
}

export async function clearDirectoryHandle(): Promise<void> {
  await idbDelete(STORE_META, 'local_dir_handle');
}
