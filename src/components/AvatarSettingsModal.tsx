import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Upload, X } from 'lucide-react';
import { AvatarConfig, ThreePresetId } from '../core/types';
import { ThreeModelBadge } from './ThreeModelBadge';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

const PRESETS: { id: ThreePresetId; label: string }[] = [
  { id: 'traveler-totem', label: 'Traveler Totem' },
  { id: 'orbital-core', label: 'Orbital Core' },
  { id: 'brass-compass', label: 'Brass Compass' },
  { id: 'monolith-prism', label: 'Monolith Prism' },
  { id: 'vintage-camera', label: 'Film Camera' },
];

interface AvatarSettingsModalProps {
  avatar: AvatarConfig;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onSaveMedia: (file: File) => Promise<string>;
  onUpdateAvatar: (next: AvatarConfig) => void;
  onClose: () => void;
}

export const AvatarSettingsModal: React.FC<AvatarSettingsModalProps> = ({
  avatar,
  resolveMedia,
  onSaveMedia,
  onUpdateAvatar,
  onClose,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const avatarUrl = useResolvedMediaUrl(avatar.mediaKey, resolveMedia);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const key = await onSaveMedia(file);
    onUpdateAvatar({ ...avatar, mode: 'photo', mediaKey: key });
    setNotice('Custom photo avatar saved.');
    e.target.value = '';
  };

  const handleUploadGlb = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const key = await onSaveMedia(file);
    onUpdateAvatar({ ...avatar, mode: '3d-glb', mediaKey: key });
    setNotice(`3D model "${file.name}" active as your avatar.`);
    e.target.value = '';
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Timeline Avatar"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.97 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#130f0c] border border-[#d96226]/30 rounded-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#f4f1ea]">Timeline Avatar</h2>
          <button type="button" onClick={onClose} aria-label="Close avatar settings" className="p-1.5 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full border-2 border-[#e5a93c] overflow-hidden bg-[#18171c] flex items-center justify-center shrink-0">
              {avatar.mode === 'photo' && avatarUrl ? (
                <img src={avatarUrl} alt={avatar.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <ThreeModelBadge
                  presetId={avatar.presetId || 'traveler-totem'}
                  glbUrl={avatar.mode === '3d-glb' ? avatarUrl : null}
                  size={60}
                />
              )}
            </div>
            <div className="flex-1">
              <label className="block text-xs text-[#9a948a] mb-1">Display Name</label>
              <input
                type="text"
                value={avatar.name}
                onChange={(e) => onUpdateAvatar({ ...avatar, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#18171c] border border-white/[0.1] hover:border-[#e5a93c] text-[#f4f1ea] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#e5a93c]" />
              Upload Photo
              <input type="file" accept="image/*" onChange={handleUploadPhoto} className="sr-only" />
            </label>
            <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#18171c] border border-white/[0.1] hover:border-[#e5a93c] text-[#f4f1ea] cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#e5a93c]" />
              Upload 3D .glb/.gltf
              <input type="file" accept=".glb,.gltf" onChange={handleUploadGlb} className="sr-only" />
            </label>
          </div>

          <div>
            <div className="text-xs text-[#9a948a] mb-2">Or select a built-in 3D mini-avatar</div>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdateAvatar({ ...avatar, mode: '3d-preset', presetId: p.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                    avatar.mode === '3d-preset' && avatar.presetId === p.id
                      ? 'bg-[#e5a93c] text-[#0b0b0d] font-semibold'
                      : 'bg-[#18171c] text-[#c7c1b6] border border-white/[0.08] hover:text-[#f4f1ea]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {notice && <p className="text-xs text-[#e5a93c]">{notice}</p>}
        </div>
      </motion.div>
    </motion.div>
  );
};
