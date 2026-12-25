import { LifeDatabase, StorageMode, StorageStatus } from '../core/types';

export type MediaFolder = 'goal_assets' | `film_rolls/${string}`;

export interface StorageAdapter {
  mode: StorageMode;
  getStatus(): StorageStatus;
  loadDatabase(): Promise<LifeDatabase | null>;
  saveDatabase(db: LifeDatabase): Promise<void>;
  saveMedia(folder: MediaFolder, fileName: string, blob: Blob): Promise<string>; // returns mediaKey
  getMediaUrl(mediaKey: string): Promise<string | null>;
  deleteMedia(mediaKey: string): Promise<void>;
  clearAll(): Promise<void>;
}

export function sanitizeFileName(name: string): string {
  const base = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 80) || `file_${Date.now()}`;
}

export function isDirectUrl(mediaKey: string): boolean {
  return (
    mediaKey.startsWith('/') ||
    mediaKey.startsWith('http://') ||
    mediaKey.startsWith('https://') ||
    mediaKey.startsWith('data:') ||
    mediaKey.startsWith('blob:')
  );
}
