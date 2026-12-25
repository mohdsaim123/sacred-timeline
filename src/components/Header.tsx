import React from 'react';
import { StorageStatus } from '../core/types';

interface HeaderProps {
  storageStatus: StorageStatus;
  onJumpTimeline: () => void;
  onJumpCamera: () => void;
  onOpenArchive: () => void;
  onOpenStorage: () => void;
  onOpenSuggestions: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  storageStatus,
  onJumpTimeline,
  onJumpCamera,
  onOpenArchive,
  onOpenStorage,
  onOpenSuggestions,
}) => {
  return (
    <header className="sticky top-0 z-40 h-16 w-full bg-[#0b0b0d]/92 border-b border-white/[0.08] px-6 md:px-10 flex items-center justify-between gap-8">
      {/* Zone 1: Single text wordmark */}
      <button
        type="button"
        onClick={onJumpTimeline}
        className="font-display text-xl font-semibold tracking-tight text-[#f4f1ea] hover:text-[#f2c15a] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        Sacred Timeline
      </button>

      {/* Zone 2: 4 clean single-line navigation links */}
      <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-sm font-medium text-[#b5afa4]">
        <button
          type="button"
          onClick={onJumpTimeline}
          className="hover:text-[#f4f1ea] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Timeline
        </button>
        <button
          type="button"
          onClick={onOpenArchive}
          className="hover:text-[#f4f1ea] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Life Archive
        </button>
        <button
          type="button"
          onClick={onJumpCamera}
          className="hover:text-[#f4f1ea] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Film Camera
        </button>
        <button
          type="button"
          onClick={onOpenStorage}
          className="hover:text-[#f4f1ea] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={storageStatus.detail}
        >
          Storage
        </button>
      </nav>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenSuggestions}
          className="px-4 py-2 text-xs font-semibold tracking-wide rounded-lg bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c15a]"
        >
          Suggest Goals
        </button>
      </div>
    </header>
  );
};
