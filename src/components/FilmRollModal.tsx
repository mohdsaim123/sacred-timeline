import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Trash2, Upload, X, Film, Video, Image as ImageIcon } from 'lucide-react';
import { FilmFrame, FilmRoll } from '../core/types';
import { MAX_FRAMES_PER_ROLL, canAddFramesToRoll, createId } from '../core/timelineMath';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

const CANISTER_COLORS = ['#d49a3a', '#c45b43', '#5c7f6f', '#6b7fa3', '#9d6b8e', '#7c6f64'];

interface FrameThumbProps {
  frame: FilmFrame;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onRemove: () => void;
}

const FrameThumb: React.FC<FrameThumbProps> = ({ frame, resolveMedia, onRemove }) => {
  const url = useResolvedMediaUrl(frame.mediaKey, resolveMedia);
  return (
    <div className="relative group aspect-[4/3] rounded-lg overflow-hidden bg-[#18171c] border border-white/[0.08]">
      {url ? (
        frame.mediaType === 'video' ? (
          <video src={url} className="w-full h-full object-cover" muted />
        ) : (
          <img src={url} alt={frame.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        )
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#6e685f]">
          {frame.mediaType === 'video' ? <Video className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/85 to-transparent text-[10px] text-[#f4f1ea] truncate">
        {frame.mediaType === 'video' ? 'Video · ' : ''}
        {frame.name}
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove frame ${frame.name}`}
        className="absolute top-1.5 right-1.5 p-1 rounded bg-black/75 text-[#f4f1ea] hover:text-[#d97757] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
      >
        <Trash2 className="w-3 h-3" />
      </button>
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
      setError('Give your film roll a title.');
      return;
    }
    setError(null);
    if (!roll) {
      const nextRoll: FilmRoll = {
        id: createId('roll'),
        title: title.trim(),
        theme: theme.trim() || '35mm archive',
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
      setNotice('Film roll details updated.');
    }
  };

  const handleUploadFrames = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!roll) return;
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const check = canAddFramesToRoll(roll, files.length);
    if (check.isFull) {
      setError(`This roll has reached the ${MAX_FRAMES_PER_ROLL}-frame limit.`);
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
        });
      }
      onUpdateRoll(roll.id, (prev) => ({
        ...prev,
        frames: [...prev.frames, ...added].slice(0, MAX_FRAMES_PER_ROLL),
      }));
      setNotice(
        `Added ${added.length} frame${added.length === 1 ? '' : 's'}.` +
          (check.rejected > 0
            ? ` ${check.rejected} file(s) skipped to enforce the ${MAX_FRAMES_PER_ROLL}-frame cap.`
            : '')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload frames.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={roll ? `Manage Film Roll: ${roll.title}` : 'Create New Film Roll'}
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
        className="w-full max-w-2xl max-h-[88vh] bg-[#101014] border border-white/[0.1] rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-[#e5a93c]" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#f4f1ea]">
                {roll ? roll.title : 'Create New Film Roll'}
              </h2>
              {roll && (
                <div className="text-xs font-mono tabular-nums text-[#9a948a]">
                  {roll.frames.length} / {MAX_FRAMES_PER_ROLL} frames
                </div>
              )}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close film roll modal" className="p-2 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {notice && (
            <div className="px-4 py-2.5 rounded-lg bg-[#1d1a12] border border-[#e5a93c]/40 text-xs text-[#f2c15a]">
              {notice}
            </div>
          )}
          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-[#261614] border border-[#d97757]/50 text-xs text-[#f0b4a2]">
              {error}
            </div>
          )}

          <form onSubmit={handleSaveMeta} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9a948a] mb-1">Roll Title *</label>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Summer in Lisbon"
                  className="w-full px-3.5 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9a948a] mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono tabular-nums text-[#f4f1ea]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#9a948a] mb-1">Theme / Film Stock Note</label>
              <input
                type="text"
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                placeholder="e.g. Dusk street walks · Portra 400"
                className="w-full px-3.5 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#9a948a]">Canister Label:</span>
                {CANISTER_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Select canister color ${hex}`}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      color === hex ? 'scale-125 ring-2 ring-white' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {roll ? 'Save Details' : 'Create Film Roll'}
              </button>
            </div>
          </form>

          {roll && (
            <div className="pt-5 border-t border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#f4f1ea]">Photos & Videos</h3>
                  <p className="text-xs text-[#8f897e]">
                    Supports images and videos, strictly capped at {MAX_FRAMES_PER_ROLL} items per roll.
                  </p>
                </div>
                <label
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    roll.frames.length >= MAX_FRAMES_PER_ROLL
                      ? 'bg-[#2a2730] text-[#7e786e] cursor-not-allowed'
                      : 'bg-[#25232b] text-[#f4f1ea] hover:bg-[#322f3a] border border-white/[0.1]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 text-[#e5a93c]" />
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
                <div className="py-10 text-center text-xs text-[#7e786e] border border-dashed border-white/[0.12] rounded-xl">
                  This canister is empty. Upload photos or videos above to load frames into it.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {roll.frames.map((frame) => (
                    <FrameThumb
                      key={frame.id}
                      frame={frame}
                      resolveMedia={resolveMedia}
                      onRemove={() =>
                        onUpdateRoll(roll.id, (prev) => ({
                          ...prev,
                          frames: prev.frames.filter((f) => f.id !== frame.id),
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
                    className="text-xs text-[#d97757] hover:underline cursor-pointer"
                  >
                    Delete Film Roll
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 text-xs text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteRoll(roll.id);
                        onClose();
                      }}
                      className="px-3 py-1 rounded-md text-xs font-semibold bg-[#c44e39] text-white cursor-pointer"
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
