import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Cloud, Download, FolderOpen, HardDrive, Trash2, X } from 'lucide-react';
import { LifeDatabase, StorageStatus } from '../core/types';
import { LocalFsAdapter } from '../storage/localFsAdapter';
import { usePWAInstall } from '../hooks/useAppHooks';

interface StorageSettingsModalProps {
  status: StorageStatus;
  database: LifeDatabase;
  initialGoogleClientId: string;
  onConnectLocalFolder: () => Promise<void>;
  onConnectGoogleDrive: (clientId: string) => Promise<void>;
  onDisconnectToSandbox: () => void;
  onClearSampleData: () => Promise<void>;
  onRestoreSampleData: () => Promise<void>;
  onClose: () => void;
}

export const StorageSettingsModal: React.FC<StorageSettingsModalProps> = ({
  status,
  database,
  initialGoogleClientId,
  onConnectLocalFolder,
  onConnectGoogleDrive,
  onDisconnectToSandbox,
  onClearSampleData,
  onRestoreSampleData,
  onClose,
}) => {
  const [clientId, setClientId] = useState(initialGoogleClientId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const handleLocalConnect = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await onConnectLocalFolder();
      setMessage('Bound local folder successfully. Your database and media now sync directly to disk.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Folder connection was cancelled or denied.');
    } finally {
      setBusy(false);
    }
  };

  const handleDriveConnect = async () => {
    if (!clientId.trim()) {
      setError('Paste your Google Cloud OAuth Client ID before connecting.');
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await onConnectGoogleDrive(clientId.trim());
      setMessage('Connected to Google Drive SacredTimeline_Vault.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Drive connection failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(database, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life_database_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Storage & Sync Settings"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] bg-[#130f0c] border border-[#d96226]/30 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f4f1ea]">Storage & Sync Vault</h2>
            <p className="text-xs text-[#9a948a] mt-0.5">
              Active: <span className="text-[#e5a93c]">{status.label}</span>
              {status.lastSyncedAt ? ` · Updated ${new Date(status.lastSyncedAt).toLocaleTimeString()}` : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close storage settings" className="p-2 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {message && (
            <div className="px-4 py-2.5 rounded-lg bg-[#1d1a12] border border-[#e5a93c]/40 text-xs text-[#f2c15a]">
              {message}
            </div>
          )}
          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-[#261614] border border-[#d97757]/50 text-xs text-[#f0b4a2]">
              {error}
            </div>
          )}

          {/* Mode 1: Local Google Drive Sync Folder */}
          <div className="p-5 rounded-xl bg-[#16151a] border border-white/[0.08] space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <FolderOpen className="w-5 h-5 text-[#e5a93c] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-[#f4f1ea]">
                    Local Desktop / Google Drive Sync Folder (Recommended)
                  </h3>
                  <p className="text-xs text-[#9a948a] mt-1 leading-relaxed">
                    Reads and writes <code className="font-mono text-[#d8d3c9]">life_database.json</code>,{' '}
                    <code className="font-mono text-[#d8d3c9]">/media/goal_assets/</code>, and{' '}
                    <code className="font-mono text-[#d8d3c9]">/media/film_rolls/&lt;roll_id&gt;/</code> directly on your computer with zero browser quota limits.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLocalConnect}
                disabled={busy || !LocalFsAdapter.isSupported()}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                Select Sync Folder
              </button>
            </div>
            {!LocalFsAdapter.isSupported() && (
              <p className="text-[11px] text-[#d97757]">
                File System Access API requires Chrome, Edge, or Electron desktop runtime.
              </p>
            )}
          </div>

          {/* Mode 2: Direct Google Drive API */}
          <div className="p-5 rounded-xl bg-[#16151a] border border-white/[0.08] space-y-3">
            <div className="flex items-start gap-3">
              <Cloud className="w-5 h-5 text-[#e5a93c] mt-0.5 shrink-0" />
              <div className="flex-1 space-y-2">
                <h3 className="text-sm font-semibold text-[#f4f1ea]">
                  Direct Google Drive API (OAuth 2.0)
                </h3>
                <p className="text-xs text-[#9a948a] leading-relaxed">
                  Authenticates strictly to your personal Google account, creates <code className="font-mono text-[#d8d3c9]">SacredTimeline_Vault</code>, and streams media directly from Drive API v3. Tokens stay in memory only.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="Paste Google Cloud OAuth Client ID (.apps.googleusercontent.com)"
                    className="flex-1 px-3 py-2 rounded-lg bg-[#1d1c23] border border-white/[0.1] text-xs font-mono text-[#f4f1ea] placeholder:text-[#66615a]"
                  />
                  <button
                    type="button"
                    onClick={handleDriveConnect}
                    disabled={busy}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#25232b] text-[#f4f1ea] hover:bg-[#322f3a] border border-white/[0.1] cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40"
                  >
                    {status.mode === 'google-drive' && status.connected ? 'Reconnect Drive' : 'Connect Google Drive'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Mode 3: Preview Sandbox */}
          <div className="p-5 rounded-xl bg-[#16151a] border border-white/[0.08] space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <HardDrive className="w-5 h-5 text-[#9a948a] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-[#f4f1ea]">Preview Sandbox (IndexedDB)</h3>
                  <p className="text-xs text-[#9a948a] mt-1 leading-relaxed">
                    Runs instantaneously with binary Blob storage for previewing without folder or OAuth setup.
                  </p>
                </div>
              </div>
              {status.mode !== 'sandbox' && (
                <button
                  type="button"
                  onClick={() => {
                    onDisconnectToSandbox();
                    setMessage('Switched back to Preview Sandbox.');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs text-[#c7c1b6] hover:text-[#f4f1ea] border border-white/[0.1] cursor-pointer whitespace-nowrap"
                >
                  Use Sandbox
                </button>
              )}
            </div>
          </div>

          {/* Utilities: Backup, Clear Sample Data, Desktop PWA Install */}
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#18171c] text-[#f4f1ea] hover:bg-[#24222a] border border-white/[0.1] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#e5a93c]" />
                Export life_database.json
              </button>
              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={install}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer"
                >
                  Install Desktop App
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {database.isSampleData && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-[#d97757] hover:bg-[#261614] border border-[#d97757]/35 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Sample Data
                </button>
              )}
              {!database.isSampleData && (
                <button
                  type="button"
                  onClick={async () => {
                    await onRestoreSampleData();
                    setMessage('Sample seed data restored.');
                  }}
                  className="px-3 py-2 rounded-lg text-xs text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
                >
                  Restore Sample Data
                </button>
              )}
              {confirmClear && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1.5 text-xs text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onClearSampleData();
                      setConfirmClear(false);
                      setMessage('Cleared sample data. You now have a clean personal vault.');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#c44e39] text-white hover:bg-[#d9614b] cursor-pointer"
                  >
                    Confirm Clear
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
