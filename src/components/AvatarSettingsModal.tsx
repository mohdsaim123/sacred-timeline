import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { AvatarConfig, TvaCharacterId } from '../core/types';
import { TvaLowPolyFigure3D, LowPolyCharacterId } from './TvaLowPolyFigure3D';

const TVA_CHARACTERS: {
  id: TvaCharacterId;
  label: string;
  subtitle: string;
  model: LowPolyCharacterId;
}[] = [
  { id: 'loki', label: 'Loki', subtitle: 'Default · God of Stories', model: 'loki-timeline' },
  { id: 'mobius', label: 'Mobius', subtitle: 'TVA Analyst · TemPad', model: 'mobius-timeline' },
  { id: 'he-who-remains', label: 'He Who Remains', subtitle: 'Citadel · End of Time', model: 'he-who-remains-timeline' },
  { id: 'sylvie', label: 'Sylvie', subtitle: 'Variant · Broken Horn', model: 'sylvie-timeline' },
  { id: 'ravonna', label: 'Ravonna Renslayer', subtitle: 'TVA Judge · Time Stick', model: 'ravonna-timeline' },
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
  onUpdateAvatar,
  onClose,
}) => {
  const [notice, setNotice] = useState<string | null>(null);
  const activeCharacter: TvaCharacterId = avatar.characterId || 'loki';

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
        className="w-full max-w-2xl max-h-[88vh] bg-[#130f0c] border border-[#d96226]/30 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#f4f1ea]">Timeline Avatar & Message</h2>
            <p className="text-xs text-[#9a948a] mt-0.5">
              Choose who walks your Sacred Timeline and customize your banner message.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close avatar settings"
            className="p-1.5 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Display Name + Custom Timeline Banner Message */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="avatar-display-name" className="block text-xs text-[#9a948a] mb-1.5">
                Display Name
              </label>
              <input
                id="avatar-display-name"
                type="text"
                value={avatar.name}
                onChange={(e) => onUpdateAvatar({ ...avatar, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
              />
            </div>
            <div>
              <label htmlFor="avatar-timeline-message" className="block text-xs text-[#9a948a] mb-1.5">
                Timeline Message
              </label>
              <input
                id="avatar-timeline-message"
                type="text"
                value={avatar.timelineMessage ?? ''}
                onChange={(e) => onUpdateAvatar({ ...avatar, timelineMessage: e.target.value })}
                placeholder="For All Time. Always."
                className="w-full px-3 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
              />
            </div>
          </div>

          {/* 5 Built-in Low-Poly 3D TVA Miniature Characters */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-[#c7c1b6]">
              Choose your Sacred Timeline figure
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {TVA_CHARACTERS.map((char) => {
                const selected = activeCharacter === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => {
                      onUpdateAvatar({
                        ...avatar,
                        mode: '3d-preset',
                        characterId: char.id,
                      });
                      setNotice(`${char.label} is now on your Sacred Timeline.`);
                    }}
                    className={`relative p-2.5 rounded-xl border flex flex-col items-center text-center transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#1e1a13] border-[#e5a93c] shadow-[0_0_20px_rgba(229,169,60,0.22)]'
                        : 'bg-[#17161b] border-white/[0.08] hover:border-white/[0.25]'
                    }`}
                  >
                    {selected && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#e5a93c] text-[#0b0b0d] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                    <TvaLowPolyFigure3D
                      character={char.model}
                      width={78}
                      height={92}
                      ariaLabel={`${char.label} 3D preview`}
                    />
                    <span className="mt-1 text-xs font-semibold text-[#f4f1ea] leading-tight">
                      {char.label}
                    </span>
                    <span className="mt-0.5 text-[9.5px] text-[#9a948a] leading-tight">
                      {char.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {notice && <p className="text-xs text-[#e5a93c] text-right">{notice}</p>}
        </div>
      </motion.div>
    </motion.div>
  );
};
