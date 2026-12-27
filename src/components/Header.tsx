import React from 'react';
import { StorageStatus } from '../core/types';

interface HeaderProps {
  storageStatus: StorageStatus;
  aiLabel: string;
  onJumpTimeline: () => void;
  onJumpTheater: () => void;
  onOpenArchive: () => void;
  onOpenStorage: () => void;
  onOpenAISettings: () => void;
  onOpenSuggestions: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  storageStatus,
  aiLabel,
  onJumpTimeline,
  onJumpTheater,
  onOpenArchive,
  onOpenStorage,
  onOpenAISettings,
  onOpenSuggestions,
}) => {
  return (
    <header className="sticky top-0 z-40 h-16 w-full bg-[#0e0b09]/96 border-b border-[#d96226]/25 px-6 md:px-10 flex items-center justify-between gap-8">
      {/* Zone 1: Single text wordmark */}
      <button
        type="button"
        onClick={onJumpTimeline}
        className="font-display text-xl font-semibold tracking-tight text-[#f4ece0] hover:text-[#f8d47b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        Sacred Timeline
      </button>

      {/* Zone 2: 4 clean single-line navigation links */}
      <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-sm font-medium text-[#b8ab98]">
        <button
          type="button"
          onClick={onJumpTimeline}
          className="hover:text-[#f4ece0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Timeline
        </button>
        <button
          type="button"
          onClick={onOpenArchive}
          className="hover:text-[#f4ece0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Life Archive
        </button>
        <button
          type="button"
          onClick={onJumpTheater}
          className="hover:text-[#f4ece0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Time Theater
        </button>
        <button
          type="button"
          onClick={onOpenStorage}
          className="hover:text-[#f4ece0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={storageStatus.detail}
        >
          Storage
        </button>
        <button
          type="button"
          onClick={onOpenAISettings}
          className="hover:text-[#f4ece0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={`AI Provider: ${aiLabel}`}
        >
          AI ({aiLabel})
        </button>
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenSuggestions}
          className="px-4 py-2 text-xs font-semibold tracking-wide rounded-lg bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2b949]"
        >
          Suggest Goals
        </button>
      </div>
    </header>
  );
};
