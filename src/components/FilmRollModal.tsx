import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Film,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { FilmFrame, FilmRoll, PhotoEffect } from '../core/types';
import { MAX_FRAMES_PER_ROLL, canAddFramesToRoll, createId } from '../core/timelineMath';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

const CANISTER_COLORS = ['#d96226', '#d49a3a', '#2eb872', '#6b7fa3', '#9d6b8e', '#7c6f64'];

const PHOTO_EFFECT_OPTIONS: { id: PhotoEffect; label: string }[] = [
  { id: 'none', label: 'Original' },
  { id: 'digicam', label: 'Digicam' },
  { id: 'old-film', label: 'Old Film' },
];

interface FrameCardProps {
  frame: FilmFrame;
  index: number;
  total: number;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onChangeEffect: (effect: PhotoEffect) => void;
}

const FrameCard: React.FC<FrameCardProps> = ({
  frame,
  index,
  total,
  resolveMedia,
  onRemove,
  onMove,
  onChangeEffect,
}) => {
  const url = useResolvedMediaUrl(frame.mediaKey, resolveMedia);
  const currentEffect: PhotoEffect = frame.photoEffect || 'none';

  return (
    <div className="rounded-xl overflow-hidden bg-[#1a1410] border border-white/[0.08] flex flex-col">
      <div className="relative aspect-[4/3] bg-[#0c0907] overflow-hidden">
        {url ? (
          frame.mediaType === 'video' ? (
            <video src={url} className="w-full h-full object-cover" muted />
          ) : (
            <img
              src={url}
              alt={frame.name}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${
                currentEffect === 'digicam'
                  ? 'photo-effect-digicam'
                  : currentEffect === 'old-film'
                  ? 'photo-effect-old-film'
                  : ''
              }`}
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[#7d6f5e]">
            {frame.mediaType === 'video' ? <Video className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
          </div>
        )}

        {/* Order & Delete controls */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Move ${frame.name} earlier`}
            className="p-1 rounded bg-black/75 text-[#f4ece0] hover:text-[#f8d47b] disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(1)}
            aria-label={`Move ${frame.name} later`}
            className="p-1 rounded bg-black/75 text-[#f4ece0] hover:text-[#f8d47b] disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove frame ${frame.name}`}
            className="p-1 rounded bg-black/75 text-[#f4ece0] hover:text-[#ef7835] cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>

        <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/85 to-transparent text-[10px] text-[#f4ece0] truncate font-medium">
          {String(index + 1).padStart(2, '0')} · {frame.name}
        </div>
      </div>

      {/* Per-photo retro camera effect toggle (STRICTLY hidden for videos!) */}
      <div className="px-2 py-2 border-t border-white/[0.06]">
        {frame.mediaType === 'image' ? (
          <div className="flex items-center gap-1" role="group" aria-label={`Camera effect for ${frame.name}`}>
            {PHOTO_EFFECT_OPTIONS.map((opt) => {
              const active = currentEffect === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeEffect(opt.id)}
                  className={`flex-1 py-1 px-1 rounded text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#d96226] text-[#fff8ef]'
                      : 'bg-[#261e18] text-[#b8ab98] hover:text-[#f4ece0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-[10px] font-mono text-[#3ed486] text-center py-1">
            Video · Original format
          </div>
        )}
      </div>
    </div>
  );
};

interface FilmRollModalProps {
  roll: FilmRoll | null; // null = create mode
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onSaveMedia: (rollId: string, file: File) => Promise<string>;
  onCreateRoll: (roll: FilmRoll) => void;
  onUpdateRoll: (rollId: string, updater: (prev: FilmRoll) => FilmRoll) => void;
  onDeleteRoll: (rollId: string) => void;
  onClose: () => void;
}

export const FilmRollModal: React.FC<FilmRollModalProps> = ({
  roll,
  resolveMedia,
  onSaveMedia,
  onCreateRoll,
  onUpdateRoll,
  onDeleteRoll,
  onClose,
}) => {
  const [title, setTitle] = useState(roll?.title || '');
  const [theme, setTheme] = useState(roll?.theme || '');
  const [date, setDate] = useState(roll?.date || new Date().toISOString().slice(0, 10));
  const [color, setColor] = useState(roll?.canisterColor || CANISTER_COLORS[0]);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Give your canister a title.');
      return;
    }
    setError(null);
    if (!roll) {
      const nextRoll: FilmRoll = {
        id: createId('roll'),
        title: title.trim(),
        theme: theme.trim() || 'TVA 35mm archive',
        date,
        canisterColor: color,
        frames: [],
        createdAt: new Date().toISOString(),
      };
      onCreateRoll(nextRoll);
      onClose();
    } else {
      onUpdateRoll(roll.id, (prev) => ({
        ...prev,
        title: title.trim(),
        theme: theme.trim(),
        date,
        canisterColor: color,
      }));
      setNotice('Canister details updated.');
    }
  };

  const handleUploadFrames = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!roll) return;
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const check = canAddFramesToRoll(roll, files.length);
    if (check.isFull) {
      setError(`This canister has reached the ${MAX_FRAMES_PER_ROLL}-item limit.`);
      e.target.value = '';
      return;
    }

    setError(null);
    setUploading(true);
    const toUpload = files.slice(0, check.allowed);
    const added: FilmFrame[] = [];

    try {
      for (const file of toUpload) {
        const key = await onSaveMedia(roll.id, file);
        const isVideo = file.type.startsWith('video/');
        added.push({
          id: createId('fr'),
          name: file.name.replace(/\.[^/.]+$/, ''),
          mediaType: isVideo ? 'video' : 'image',
          mediaKey: key,
          mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
          capturedAt: new Date().toISOString(),
          photoEffect: isVideo ? undefined : 'none',
        });
      }
      onUpdateRoll(roll.id, (prev) => ({
        ...prev,
        frames: [...prev.frames, ...added].slice(0, MAX_FRAMES_PER_ROLL),
      }));
      setNotice(
        `Added ${added.length} item${added.length === 1 ? '' : 's'}.` +
          (check.rejected > 0
            ? ` ${check.rejected} file(s) skipped to enforce the ${MAX_FRAMES_PER_ROLL}-item cap.`
            : '')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload media.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleMoveFrame = (index: number, direction: -1 | 1) => {
    if (!roll) return;
    const target = index + direction;
    if (target < 0 || target >= roll.frames.length) return;
    onUpdateRoll(roll.id, (prev) => {
      const nextFrames = [...prev.frames];
      const [moved] = nextFrames.splice(index, 1);
      nextFrames.splice(target, 0, moved);
      return { ...prev, frames: nextFrames };
    });
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={roll ? `Edit Canister: ${roll.title}` : 'New Film Canister'}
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
        className="w-full max-w-3xl max-h-[88vh] bg-[#130f0c] border border-[#d96226]/35 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-[#ef7835]" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f4ece0]">
                {roll ? `Edit Canister · ${roll.title}` : 'New Film Canister'}
              </h2>
              {roll && (
                <div className="text-xs font-mono tabular-nums text-[#a69987]">
                  {roll.frames.length} / {MAX_FRAMES_PER_ROLL} items
                </div>
              )}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close canister modal" className="p-2 text-[#a69987] hover:text-[#f4ece0] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {notice && (
            <div className="px-4 py-2.5 rounded-lg bg-[#1c231b] border border-[#2eb872]/45 text-xs text-[#9df5c8]">
              {notice}
            </div>
          )}
          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-[#28130c] border border-[#ef7835]/55 text-xs text-[#ffbe94]">
              {error}
            </div>
          )}

          <form onSubmit={handleSaveMeta} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#a69987] mb-1">Canister Title *</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Summer in Lisbon"
                  className="w-full px-3.5 py-2 rounded-lg bg-[#1b1511] border border-white/[0.12] text-sm text-[#f4ece0] focus:outline-none focus:border-[#f2b949]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#a69987] mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#1b1511] border border-white/[0.12] text-sm font-mono tabular-nums text-[#f4ece0] focus:outline-none focus:border-[#f2b949]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#a69987] mb-1">Theme / Film Stock Note</label>
              <input
                type="text"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder="e.g. Dusk street walks · Portra 400"
                className="w-full px-3.5 py-2 rounded-lg bg-[#1b1511] border border-white/[0.12] text-sm text-[#f4ece0] focus:outline-none focus:border-[#f2b949]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#a69987]">Label Color:</span>
                {CANISTER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Select canister color ${hex}`}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      color === hex ? 'scale-125 ring-2 ring-[#f8d47b]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {roll ? 'Save Details' : 'Create Canister'}
              </button>
            </div>
          </form>

          {roll && (
            <div className="pt-5 border-t border-white/[0.08] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#f4ece0]">Media & Per-Photo Retro Effects</h3>
                  <p className="text-xs text-[#a69987]">
                    Choose <strong className="text-[#f2b949]">Digicam</strong> or <strong className="text-[#f2b949]">Old Film</strong> on individual photos (videos stay original). Max {MAX_FRAMES_PER_ROLL} items.
                  </p>
                </div>
                <label
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    roll.frames.length >= MAX_FRAMES_PER_ROLL
                      ? 'bg-[#2a221c] text-[#7d6f5e] cursor-not-allowed'
                      : 'bg-[#261e18] text-[#f4ece0] hover:bg-[#332820] border border-[#f2b949]/25'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 text-[#f2b949]" />
                  {uploading ? 'Uploading…' : 'Add Photos / Videos'}
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    disabled={uploading || roll.frames.length >= MAX_FRAMES_PER_ROLL}
                    onChange={handleUploadFrames}
                    className="sr-only"
                  />
                </label>
              </div>

              {roll.frames.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#8f8272] border border-dashed border-[#d96226]/30 rounded-xl">
                  This canister is empty. Upload photos or videos above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                  {roll.frames.map((frame, idx) => (
                    <FrameCard
                      key={frame.id}
                      frame={frame}
                      index={idx}
                      total={roll.frames.length}
                      resolveMedia={resolveMedia}
                      onMove={(dir) => handleMoveFrame(idx, dir)}
                      onRemove={() =>
                        onUpdateRoll(roll.id, (prev) => ({
                          ...prev,
                          frames: prev.frames.filter((f) => f.id !== frame.id),
                        }))
                      }
                      onChangeEffect={(effect) =>
                        onUpdateRoll(roll.id, (prev) => ({
                          ...prev,
                          frames: prev.frames.map((f) =>
                            f.id === frame.id && f.mediaType === 'image'
                              ? { ...f, photoEffect: effect }
                              : f
                          ),
                        }))
                      }
                    />
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-end">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-xs text-[#ef7835] hover:underline cursor-pointer"
                  >
                    Delete Canister
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 text-xs text-[#a69987] hover:text-[#f4ece0] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteRoll(roll.id);
                        onClose();
                      }}
                      className="px-3 py-1 rounded-md text-xs font-semibold bg-[#d96226] text-[#fff8ef] cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
