import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Archive,
  Clock,
  Film,
  HardDrive,
  Plus,
  Search,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RankedGoal } from '../core/timelineMath';

interface CommandPaletteModalProps {
  goals: RankedGoal[];
  soundOn: boolean;
  onToggleSound: () => void;
  onSelectGoal: (goalId: string) => void;
  onAddGoal: () => void;
  onJumpTimeline: () => void;
  onJumpTheater: () => void;
  onOpenArchive: () => void;
  onOpenAvatar: () => void;
  onOpenStorage: () => void;
  onOpenAISettings: () => void;
  onOpenSuggestions: () => void;
  onClose: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  meta: string;
  group: 'Actions' | 'Goals';
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  goals,
  soundOn,
  onToggleSound,
  onSelectGoal,
  onAddGoal,
  onJumpTimeline,
  onJumpTheater,
  onOpenArchive,
  onOpenAvatar,
  onOpenStorage,
  onOpenAISettings,
  onOpenSuggestions,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: 'act-add-goal',
        label: 'Add New Goal Branch',
        meta: 'Create',
        group: 'Actions',
        icon: <Plus className="w-4 h-4 text-[#f2b949]" />,
        run: onAddGoal,
      },
      {
        id: 'act-suggest',
        label: 'AI Goal Suggestions',
        meta: 'AI',
        group: 'Actions',
        icon: <Sparkles className="w-4 h-4 text-[#ef7835]" />,
        run: onOpenSuggestions,
      },
      {
        id: 'act-archive',
        label: 'Open Life Archive',
        meta: 'Records',
        group: 'Actions',
        icon: <Archive className="w-4 h-4 text-[#7cf0b4]" />,
        run: onOpenArchive,
      },
      {
        id: 'act-timeline',
        label: 'Jump to Sacred Timeline',
        meta: 'Navigate',
        group: 'Actions',
        icon: <Clock className="w-4 h-4 text-[#f2b949]" />,
        run: onJumpTimeline,
      },
      {
        id: 'act-theater',
        label: 'Jump to Time Theater',
        meta: 'Navigate',
        group: 'Actions',
        icon: <Film className="w-4 h-4 text-[#ef7835]" />,
        run: onJumpTheater,
      },
      {
        id: 'act-avatar',
        label: 'Change Timeline Avatar & Message',
        meta: 'Customize',
        group: 'Actions',
        icon: <User className="w-4 h-4 text-[#7cf0b4]" />,
        run: onOpenAvatar,
      },
      {
        id: 'act-ai-settings',
        label: 'AI Provider & API Key Settings',
        meta: 'Settings',
        group: 'Actions',
        icon: <Sparkles className="w-4 h-4 text-[#f2b949]" />,
        run: onOpenAISettings,
      },
      {
        id: 'act-storage',
        label: 'Storage & Backup Vault',
        meta: 'Settings',
        group: 'Actions',
        icon: <HardDrive className="w-4 h-4 text-[#b8ab98]" />,
        run: onOpenStorage,
      },
      {
        id: 'act-sound',
        label: soundOn ? 'Mute TVA Sound Effects' : 'Enable TVA Sound Effects',
        meta: soundOn ? 'On' : 'Off',
        group: 'Actions',
        icon: soundOn ? (
          <Volume2 className="w-4 h-4 text-[#7cf0b4]" />
        ) : (
          <VolumeX className="w-4 h-4 text-[#9a948a]" />
        ),
        run: onToggleSound,
      },
    ];

    const goalItems: PaletteItem[] = goals.map((g) => ({
      id: `goal-${g.id}`,
      label: g.title,
      meta: g.isPurpose ? 'Rank 1 · Purpose' : `Rank ${g.rank} · ${g.targetDate || 'TBD'}`,
      group: 'Goals',
      icon: <Clock className="w-4 h-4 text-[#f2b949]/80" />,
      run: () => onSelectGoal(g.id),
    }));

    const q = query.trim().toLowerCase();
    const all = [...actions, ...goalItems];
    if (!q) return all;
    return all.filter(
      (item) => item.label.toLowerCase().includes(q) || item.meta.toLowerCase().includes(q)
    );
  }, [
    goals,
    query,
    soundOn,
    onAddGoal,
    onJumpTimeline,
    onJumpTheater,
    onOpenArchive,
    onOpenAvatar,
    onOpenStorage,
    onOpenAISettings,
    onOpenSuggestions,
    onSelectGoal,
    onToggleSound,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].run();
      onClose();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[90] bg-black/75 flex items-start justify-center pt-[14vh] p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg bg-[#130f0c] border border-[#f2b949]/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[68vh]"
      >
        <div className="px-4 py-3 border-b border-white/[0.08] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#f2b949] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a goal or run an action..."
            className="flex-1 bg-transparent text-sm text-[#f4f1ea] placeholder:text-[#7e7569] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close palette"
            className="p-1 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#8f897e]">
              No matching goals or actions.
            </div>
          ) : (
            items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full px-3 py-2.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  idx === activeIndex ? 'bg-[#241c15] text-[#f4f1ea]' : 'text-[#c7baa8] hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {item.icon}
                  <span className="text-xs font-medium truncate">{item.label}</span>
                </span>
                <span className="font-mono text-[10px] text-[#9a8e7d] whitespace-nowrap shrink-0">
                  {item.meta}
                </span>
              </button>
            ))
          )}
        </div>
        <div className="px-4 py-2 border-t border-white/[0.06] flex items-center justify-between font-mono text-[10px] text-[#8a7d6d]">
          <span>↑↓ navigate · Enter select · Esc close</span>
          <span>Ctrl+K</span>
        </div>
      </motion.div>
    </motion.div>
  );
};
