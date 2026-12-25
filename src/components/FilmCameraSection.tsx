import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Plus,
  Power,
  Settings2,
  ArrowUpFromLine,
} from 'lucide-react';
import { FilmRoll } from '../core/types';
import { MAX_FRAMES_PER_ROLL, formatFrameCounter } from '../core/timelineMath';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

const SCATTER_LAYOUT = [
  { x: 0, y: 0, rot: -11 },
  { x: 148, y: 58, rot: 8 },
  { x: 24, y: 156, rot: 14 },
  { x: 172, y: 196, rot: -7 },
  { x: 86, y: 292, rot: 5 },
  { x: 224, y: 112, rot: -16 },
];

interface CanisterProps {
  roll: FilmRoll;
  isLoaded: boolean;
  isLoadingThis: boolean;
  scatterIdx: number;
  onTriggerLoad: (rollId: string) => void;
  onManage: (roll: FilmRoll) => void;
}

const ScatteredCanister: React.FC<CanisterProps> = ({
  roll,
  isLoaded,
  isLoadingThis,
  scatterIdx,
  onTriggerLoad,
  onManage,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const HOLD_MS = 800;

  const stopHold = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setHoldProgress(0);
  }, []);

  const startHold = () => {
    if (isLoaded || isLoadingThis) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startRef.current) / HOLD_MS);
      setHoldProgress(p);
      if (p >= 1) {
        stopHold();
        onTriggerLoad(roll.id);
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => stopHold(), [stopHold]);

  const slot = SCATTER_LAYOUT[scatterIdx % SCATTER_LAYOUT.length];
  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <motion.div
      style={{ transformOrigin: 'center center' }}
      initial={false}
      animate={{
        rotate: isLoadingThis ? 0 : slot.rot,
        scale: isLoadingThis ? 0.65 : isLoaded ? 0.92 : 1,
        opacity: isLoaded ? 0.35 : isLoadingThis ? 0.15 : 1,
        y: isLoadingThis ? -28 : 0,
      }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative select-none"
    >
      <button
        type="button"
        onMouseEnter={startHold}
        onMouseLeave={stopHold}
        onFocus={startHold}
        onBlur={stopHold}
        onClick={() => onTriggerLoad(roll.id)}
        aria-label={`Load film roll: ${roll.title} (${roll.frames.length} of ${MAX_FRAMES_PER_ROLL} frames). Hover and hold or click to load.`}
        className="relative group flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e5a93c] rounded-xl p-2"
      >
        {/* Hover-and-hold radial progress ring */}
        <svg
          className="absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] -rotate-90 pointer-events-none"
          viewBox="0 0 88 88"
        >
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke="rgba(229, 169, 60, 0.9)"
            strokeWidth="3"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - holdProgress)}
            style={{ opacity: holdProgress > 0 ? 1 : 0, transition: 'opacity 150ms ease' }}
          />
        </svg>

        {/* Realistic 35mm canister body */}
        <div className="relative w-16 h-24 rounded-md overflow-hidden shadow-[0_14px_24px_rgba(0,0,0,0.65)] border border-black/50 flex flex-col">
          {/* Spool knob */}
          <div className="w-6 h-2 bg-[#111] mx-auto -mt-0.5 rounded-t-sm border-x border-t border-white/15" />
          {/* Top metal cap */}
          <div className="h-3 bg-gradient-to-r from-[#2c2a29] via-[#54514e] to-[#211f1e] border-b border-black/60" />
          {/* Color label band */}
          <div
            className="flex-1 relative px-1.5 py-2 flex flex-col justify-between text-[#0d0c0e]"
            style={{
              background: `linear-gradient(105deg, ${roll.canisterColor} 0%, ${roll.canisterColor}dd 65%, #1d1b1a 100%)`,
            }}
          >
            <span className="font-mono text-[8px] font-medium tracking-wider opacity-85">
              35MM · {roll.frames.length}/{MAX_FRAMES_PER_ROLL}
            </span>
            <span className="font-display text-[11px] font-semibold leading-tight line-clamp-2 text-left">
              {roll.title}
            </span>
            <span className="font-mono text-[7px] opacity-75">DX 400</span>
          </div>
          {/* Bottom cap */}
          <div className="h-2.5 bg-gradient-to-r from-[#232120] via-[#484542] to-[#1a1918] border-t border-black/60" />
        </div>

        {/* Unboxed caption */}
        <div className="mt-2 text-center max-w-[118px]">
          <div className="text-[11px] font-medium text-[#eae6de] truncate group-hover:text-[#f2c15a]">
            {roll.title}
          </div>
          <div className="font-mono text-[10px] tabular-nums text-[#8f897e]">
            {isLoaded ? 'In camera' : holdProgress > 0 ? 'Loading…' : `${roll.frames.length} / ${MAX_FRAMES_PER_ROLL}`}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onManage(roll);
        }}
        aria-label={`Manage frames in ${roll.title}`}
        className="absolute top-1 right-3 p-1.5 rounded-full bg-[#18171c] border border-white/[0.16] text-[#9a948a] hover:text-[#f2c15a] transition-colors cursor-pointer"
        title="Add or manage frames"
      >
        <Settings2 className="w-3 h-3" />
      </button>
    </motion.div>
  );
};

interface FilmCameraSectionProps {
  filmRolls: FilmRoll[];
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onOpenCreateRoll: () => void;
  onManageRoll: (roll: FilmRoll) => void;
}

export const FilmCameraSection: React.FC<FilmCameraSectionProps> = ({
  filmRolls,
  resolveMedia,
  onOpenCreateRoll,
  onManageRoll,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [edgeListVisible, setEdgeListVisible] = useState(false);

  const [loadedRollId, setLoadedRollId] = useState<string | null>(null);
  const [loadingRollId, setLoadingRollId] = useState<string | null>(null);
  const [doorOpen, setDoorOpen] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);

  const loadedRoll = filmRolls.find((r) => r.id === loadedRollId) ?? null;
  const activeFrame = loadedRoll && loadedRoll.frames.length > 0
    ? loadedRoll.frames[Math.min(frameIndex, loadedRoll.frames.length - 1)]
    : null;
  const activeFrameUrl = useResolvedMediaUrl(activeFrame?.mediaKey, resolveMedia);

  // Strict visibility rule: Edge list is completely hidden while viewing the Sacred Timeline above,
  // and ONLY appears once the user scrolls down into The Film Camera section.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setEdgeListVisible(entry.isIntersecting && entry.intersectionRatio >= 0.22);
      },
      { threshold: [0, 0.15, 0.22, 0.45, 0.8] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load roll with physical animation sequence
  const triggerLoadRoll = useCallback((rollId: string) => {
    if (loadingRollId || rollId === loadedRollId) return;
    const target = filmRolls.find((r) => r.id === rollId);
    if (!target) return;

    setCameraOn(false);
    setLoadingRollId(rollId);
    setDoorOpen(true);

    window.setTimeout(() => {
      setLoadedRollId(rollId);
      setFrameIndex(0);
    }, 520);

    window.setTimeout(() => {
      setDoorOpen(false);
      setLoadingRollId(null);
    }, 1050);
  }, [filmRolls, loadedRollId, loadingRollId]);

  const handleAdvance = useCallback(() => {
    if (!cameraOn || !loadedRoll || loadedRoll.frames.length === 0) return;
    setShutterFlash(true);
    setFrameIndex((prev) => (prev + 1) % loadedRoll.frames.length);
    window.setTimeout(() => setShutterFlash(false), 160);
  }, [cameraOn, loadedRoll]);

  const handlePrev = useCallback(() => {
    if (!cameraOn || !loadedRoll || loadedRoll.frames.length === 0) return;
    setShutterFlash(true);
    setFrameIndex((prev) => (prev - 1 + loadedRoll.frames.length) % loadedRoll.frames.length);
    window.setTimeout(() => setShutterFlash(false), 160);
  }, [cameraOn, loadedRoll]);

  const handleEject = () => {
    setCameraOn(false);
    setDoorOpen(true);
    window.setTimeout(() => {
      setLoadedRollId(null);
      setFrameIndex(0);
    }, 320);
    window.setTimeout(() => {
      setDoorOpen(false);
    }, 680);
  };

  // Optional keyboard companion (ArrowRight / ArrowLeft) when camera is active
  useEffect(() => {
    if (!cameraOn) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleAdvance();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cameraOn, handleAdvance, handlePrev]);

  const loadingRollObj = filmRolls.find((r) => r.id === loadingRollId) ?? null;

  return (
    <section
      ref={sectionRef}
      id="film-camera-section"
      aria-label="The Film Camera"
      className="relative min-h-screen w-full darkroom-surface px-6 md:px-12 py-16 md:py-20 overflow-hidden"
    >
      {/* Header row */}
      <div className="max-w-[1380px] mx-auto flex flex-wrap items-end justify-between gap-6 mb-12">
        <div>
          <div className="text-xs font-mono text-[#9a948a] tracking-wide">
            Analog Memory Vault · {filmRolls.length} film roll{filmRolls.length === 1 ? '' : 's'} · max {MAX_FRAMES_PER_ROLL} frames each
          </div>
          <h2 className="mt-1 font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#f4f1ea]">
            The Film Camera
          </h2>
          <p className="mt-1.5 text-sm text-[#a8a196] max-w-xl">
            Hover and hold any scattered canister beside the camera (or choose from the right edge list) to load a roll, then power on the viewfinder and press the shutter to advance through your frames.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateRoll}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Create New Film Roll
        </button>
      </div>

      {/* Main Darkroom Workbench: Vintage Film Camera + Scattered Film Rolls */}
      <div className="relative max-w-[1380px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pr-0 lg:pr-52">
        {/* Gliding canister load animation */}
        <AnimatePresence>
          {loadingRollObj && (
            <motion.div
              key={loadingRollObj.id}
              initial={{ x: 640, y: 120, rotate: -14, scale: 1, opacity: 1 }}
              animate={{ x: 180, y: 170, rotate: 0, scale: 0.72, opacity: 0.9 }}
              exit={{ scale: 0.3, opacity: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none hidden lg:flex absolute z-40 w-16 h-24 rounded-md shadow-2xl border border-white/20 items-center justify-center"
              style={{ backgroundColor: loadingRollObj.canisterColor }}
            >
              <span className="font-mono text-[9px] font-bold text-black px-1 text-center leading-tight">
                {loadingRollObj.title}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left / Center: Detailed Vintage 35mm Film Camera Chassis */}
        <div className="lg:col-span-8">
          <div className="relative rounded-[28px] camera-brushed-metal p-4 md:p-5 shadow-[0_32px_80px_rgba(0,0,0,0.85)] border border-white/[0.14]">
            {/* Top Mechanical Plate: Hot shoe, Frame Counter, Start Camera & Shutter Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 px-4 pb-4 border-b border-white/[0.1]">
              {/* Left dials */}
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#4d4a46] to-[#1f1e1c] border border-white/15 shadow-inner flex items-center justify-center" title="Rewind crank">
                  <div className="w-5 h-1 bg-[#111] rounded-full rotate-45" />
                </div>
                <div className="hidden sm:flex flex-col">
                  <span className="font-mono text-[10px] text-[#9a948a] tracking-widest">
                    MODEL M-35
                  </span>
                  <span className="text-xs font-medium text-[#e5e0d6]">
                    {loadedRoll ? loadedRoll.title : 'No film loaded'}
                  </span>
                </div>
              </div>

              {/* Right Hardware Controls: Frame Counter + Start Camera + Shutter Advance */}
              <div className="flex flex-wrap items-center gap-3">
                {/* Tiny mechanical frame counter window */}
                <div
                  data-testid="camera-frame-counter"
                  className="px-3 py-1.5 rounded-md bg-[#09090b] border border-white/[0.15] font-mono text-xs tabular-nums text-[#f2c15a] shadow-inner"
                >
                  {loadedRoll
                    ? formatFrameCounter(frameIndex, loadedRoll.frames.length, MAX_FRAMES_PER_ROLL)
                    : '00 / 50'}
                </div>

                {/* Start Camera button directly on camera body */}
                <button
                  type="button"
                  onClick={() => {
                    if (!loadedRoll) return;
                    setCameraOn((v) => !v);
                  }}
                  disabled={!loadedRoll}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    cameraOn
                      ? 'bg-[#d97757] text-[#0b0b0d] hover:bg-[#e88c6f]'
                      : 'bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a]'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {cameraOn ? 'Stop Camera' : 'Start Camera'}
                </button>

                {/* Physical Shutter / Advance button */}
                <button
                  type="button"
                  onClick={handleAdvance}
                  disabled={!cameraOn || !loadedRoll || loadedRoll.frames.length === 0}
                  aria-label="Press shutter to advance to next frame"
                  className="relative px-4 py-2 rounded-full bg-gradient-to-b from-[#d8d3c9] to-[#8f897e] text-[#0b0b0d] font-semibold text-xs border-2 border-[#1f1e1c] shadow-[0_4px_0_#1a1917] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  Shutter · Next
                </button>
              </div>
            </div>

            {/* Camera Leatherette Body & Viewfinder Screen */}
            <div className="mt-4 rounded-2xl camera-leatherette border border-black/80 p-4 md:p-6 relative overflow-hidden">
              {/* Film Compartment Door Overlay Animation */}
              <AnimatePresence>
                {doorOpen && (
                  <motion.div
                    initial={{ scaleX: 0, opacity: 0.7 }}
                    animate={{ scaleX: 1, opacity: 1 }}
                    exit={{ scaleX: 0, opacity: 0.6 }}
                    transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    style={{ transformOrigin: 'left center' }}
                    className="absolute inset-0 z-30 bg-[#141316]/95 border-r-2 border-[#e5a93c]/60 flex items-center justify-center"
                  >
                    <div className="text-center space-y-2">
                      <div className="font-mono text-xs text-[#e5a93c]">
                        {loadedRollId && !loadingRollId ? 'Ejecting film roll…' : 'Loading canister into chamber…'}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Viewfinder Frame */}
              <div className="relative aspect-[16/10] w-full rounded-xl bg-[#070709] border-[6px] border-[#111014] shadow-[inset_0_0_40px_rgba(0,0,0,0.9)] overflow-hidden flex items-center justify-center">
                {/* Shutter mechanical wipe flash */}
                <AnimatePresence>
                  {shutterFlash && (
                    <motion.div
                      initial={{ opacity: 0.9 }}
                      animate={{ opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                      className="absolute inset-0 bg-black z-20 pointer-events-none"
                    />
                  )}
                </AnimatePresence>

                {!loadedRoll ? (
                  <div className="text-center px-6 space-y-3">
                    <div className="w-24 h-24 mx-auto rounded-full border-4 border-white/[0.08] bg-radial from-[#202026] to-[#08080a] flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full border border-[#e5a93c]/35" />
                    </div>
                    <p className="font-display text-lg text-[#d8d3c9]">Chamber Empty</p>
                    <p className="text-xs text-[#7e786e] max-w-sm mx-auto">
                      Hover and hold any scattered film roll beside the camera for 0.8s (or select one from the edge list) to load it.
                    </p>
                  </div>
                ) : !cameraOn ? (
                  <div className="text-center px-6 space-y-3">
                    <div
                      className="w-12 h-16 mx-auto rounded border border-white/20 shadow-lg"
                      style={{ backgroundColor: loadedRoll.canisterColor }}
                    />
                    <p className="font-display text-xl text-[#f4f1ea]">{loadedRoll.title}</p>
                    <p className="text-xs text-[#9a948a]">
                      Loaded · {loadedRoll.frames.length} / {MAX_FRAMES_PER_ROLL} frames ready. Press <strong className="text-[#e5a93c]">Start Camera</strong> above.
                    </p>
                  </div>
                ) : !activeFrame ? (
                  <div className="text-center px-6 space-y-3">
                    <p className="text-sm text-[#c7c1b6]">This roll has no frames yet.</p>
                    <button
                      type="button"
                      onClick={() => onManageRoll(loadedRoll)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      Add Photos / Videos
                    </button>
                  </div>
                ) : activeFrame.mediaType === 'video' ? (
                  activeFrameUrl ? (
                    <video
                      key={activeFrame.id}
                      src={activeFrameUrl}
                      controls
                      autoPlay
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <div className="text-xs text-[#8f897e]">Loading video stream…</div>
                  )
                ) : (
                  activeFrameUrl ? (
                    <motion.img
                      key={activeFrame.id}
                      initial={{ opacity: 0.2, x: 18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      src={activeFrameUrl}
                      alt={activeFrame.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : (
                    <div className="text-xs text-[#8f897e]">Loading frame…</div>
                  )
                )}

                {/* Frame matte display keeps white film borders clean */}
              </div>

              {/* Clean caption strip strictly beneath viewfinder frame */}
              {cameraOn && activeFrame && (
                <div className="mt-3 px-1 flex items-baseline justify-between gap-4 border-t border-white/[0.08] pt-3">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#f4f1ea]">{activeFrame.name}</span>
                    {activeFrame.caption && (
                      <span className="ml-2 text-xs text-[#9a948a]">{activeFrame.caption}</span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-[#f2c15a] shrink-0">
                    Frame {frameIndex + 1} of {loadedRoll?.frames.length}
                  </div>
                </div>
              )}

              {/* Camera Bottom Deck Controls: Prev / Manage Roll / Eject */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={!cameraOn || !loadedRoll || loadedRoll.frames.length < 2}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1d1c22] text-[#e5e0d6] hover:bg-[#2a2831] border border-white/[0.1] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Rewind
                  </button>
                  <button
                    type="button"
                    onClick={handleAdvance}
                    disabled={!cameraOn || !loadedRoll || loadedRoll.frames.length < 2}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1d1c22] text-[#e5e0d6] hover:bg-[#2a2831] border border-white/[0.1] disabled:opacity-35 cursor-pointer"
                  >
                    Advance
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {loadedRoll && (
                    <>
                      <button
                        type="button"
                        onClick={() => onManageRoll(loadedRoll)}
                        className="px-3 py-1.5 rounded-lg text-xs text-[#c7c1b6] hover:text-[#f4f1ea] border border-white/[0.08] cursor-pointer"
                      >
                        Manage Roll
                      </button>
                      <button
                        type="button"
                        onClick={handleEject}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#d97757] hover:bg-[#261614] border border-[#d97757]/35 cursor-pointer"
                      >
                        <ArrowUpFromLine className="w-3.5 h-3.5" />
                        Eject Roll
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Naturally Scattered 35mm Film Canisters on the Darkroom Desk */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#f4f1ea]">Film Rolls on Desk</h3>
            <span className="text-[11px] font-mono text-[#8f897e]">Hold 0.8s or click</span>
          </div>

          {filmRolls.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-white/15 text-center space-y-3">
              <p className="text-xs text-[#9a948a]">No film rolls yet.</p>
              <button
                type="button"
                onClick={onOpenCreateRoll}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] cursor-pointer"
              >
                Create First Roll
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 pt-2">
              {filmRolls.map((roll, idx) => (
                <ScatteredCanister
                  key={roll.id}
                  roll={roll}
                  scatterIdx={idx}
                  isLoaded={loadedRollId === roll.id}
                  isLoadingThis={loadingRollId === roll.id}
                  onTriggerLoad={triggerLoadRoll}
                  onManage={onManageRoll}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Scroll-Activated Right Edge List of Film Rolls (HIDDEN above in Sacred Timeline!) */}
      <AnimatePresence>
        {edgeListVisible && (
          <motion.aside
            aria-label="Film rolls quick selector"
            data-testid="film-roll-edge-list"
            initial={{ x: 110, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 110, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="hidden md:flex fixed right-3 top-1/2 -translate-y-1/2 z-30 w-44 flex-col gap-1.5 bg-[#141317]/94 border border-white/[0.12] rounded-2xl p-2.5 shadow-2xl"
          >
            <div className="px-2 pt-1 pb-1.5 border-b border-white/[0.08] flex items-center justify-between">
              <span className="font-mono text-[10px] text-[#e5a93c] tracking-wide">
                Film Rolls
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[#8f897e]">
                {filmRolls.length}
              </span>
            </div>
            <div className="max-h-64 overflow-y-auto space-y-1">
              {filmRolls.map((roll) => {
                const active = loadedRollId === roll.id;
                return (
                  <button
                    key={roll.id}
                    type="button"
                    onClick={() => triggerLoadRoll(roll.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-center gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#e5a93c]/20 border border-[#e5a93c]/50 text-[#f9e5b3]'
                        : 'hover:bg-white/[0.06] text-[#d6d1c8]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-5 rounded-sm shrink-0"
                      style={{ backgroundColor: roll.canisterColor }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-medium truncate">{roll.title}</span>
                      <span className="block font-mono text-[9px] tabular-nums text-[#8f897e]">
                        {roll.frames.length} / {MAX_FRAMES_PER_ROLL}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onOpenCreateRoll}
              className="mt-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#c7c1b6] hover:text-[#f2c15a] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              New Roll
            </button>
          </motion.aside>
        )}
      </AnimatePresence>
    </section>
  );
};
