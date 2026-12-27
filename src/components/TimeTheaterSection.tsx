import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Pause,
  Pencil,
  Play,
  Plus,
  X,
} from 'lucide-react';
import { FilmRoll } from '../core/types';
import { MAX_FRAMES_PER_ROLL, formatFrameCounter } from '../core/timelineMath';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';
import { MiniTheaterLoki, MiniTheaterMobius } from './TvaCharacters';
import { playTvaSound } from '../core/soundFx';

function formatDigicamStamp(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return `'26 01 01`;
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
}

interface DeskCanisterProps {
  roll: FilmRoll;
  isLoaded: boolean;
  isLoadingThis: boolean;
  onTriggerLoad: (rollId: string) => void;
  onManage: (roll: FilmRoll) => void;
}

const DeskCanister: React.FC<DeskCanisterProps> = ({
  roll,
  isLoaded,
  isLoadingThis,
  onTriggerLoad,
  onManage,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const HOLD_MS = 1600;

  const stopHold = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setHoldProgress(0);
  }, []);

  const startHold = () => {
    if (isLoaded || isLoadingThis || isDraggingRef.current) return;
    stopHold();
    startRef.current = performance.now();
    const tick = (now: number) => {
      if (isDraggingRef.current) {
        stopHold();
        return;
      }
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

  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <motion.div
      draggable={!isLoaded && !isLoadingThis}
      onDragStart={(e) => {
        isDraggingRef.current = true;
        const dt = (e as unknown as React.DragEvent).dataTransfer;
        if (dt) {
          dt.setData('text/plain', roll.id);
          dt.effectAllowed = 'move';
        }
        stopHold();
      }}
      onDrag={() => {
        if (!isDraggingRef.current) isDraggingRef.current = true;
        if (rafRef.current) stopHold();
      }}
      onDragEnd={() => {
        isDraggingRef.current = false;
        stopHold();
      }}
      animate={{
        scale: isLoadingThis ? 0.65 : isLoaded ? 0.94 : 1,
        opacity: isLoaded ? 0.42 : isLoadingThis ? 0.2 : 1,
      }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="relative group flex flex-col items-center select-none"
    >
      <button
        type="button"
        onMouseDown={stopHold}
        onMouseEnter={startHold}
        onMouseLeave={stopHold}
        onFocus={(e) => {
          // Only start hold timer on keyboard focus, not mouse click/drag focus
          if (e.currentTarget.matches(':focus-visible')) startHold();
        }}
        onBlur={stopHold}
        onClick={() => onTriggerLoad(roll.id)}
        aria-label={`Insert canister ${roll.title} into Projector Orb (${roll.frames.length} of ${MAX_FRAMES_PER_ROLL} items). Hold 1.6s, click, or drag to the Orb.`}
        className="relative flex flex-col items-center cursor-pointer p-2 rounded-xl focus-visible:outline-2 focus-visible:outline-[#f2b949]"
      >
        {/* 1.6s radial hold indicator */}
        <svg
          className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none"
          viewBox="0 0 88 88"
        >
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke="#ef7835"
            strokeWidth="3.2"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - holdProgress)}
            style={{ opacity: holdProgress > 0 ? 1 : 0, transition: 'opacity 140ms ease' }}
          />
        </svg>

        {/* Retro 35mm TVA Canister */}
        <div className="relative w-[78px] h-[98px] rounded-md overflow-hidden shadow-[0_12px_24px_rgba(0,0,0,0.75)] border border-black/60 flex flex-col transition-transform duration-200 group-hover:-translate-y-1">
          <div className="w-5 h-2 bg-[#14100d] mx-auto -mt-0.5 rounded-t-sm border-x border-t border-white/15" />
          <div className="h-2.5 bg-gradient-to-r from-[#2c2520] via-[#5d5044] to-[#231d19] border-b border-black/60" />
          <div
            className="flex-1 px-1.5 py-1.5 flex flex-col justify-between text-[#0d0a08]"
            style={{
              background: `linear-gradient(108deg, ${roll.canisterColor} 0%, ${roll.canisterColor}e0 68%, #1c1510 100%)`,
            }}
          >
            <span className="font-mono text-[8px] font-semibold opacity-90">
              TVA · {roll.frames.length}/{MAX_FRAMES_PER_ROLL}
            </span>
            <span className="font-display text-[9.5px] font-semibold leading-[1.18] line-clamp-2 text-left break-words">
              {roll.title}
            </span>
            <span className="font-mono text-[7px] opacity-80">35MM</span>
          </div>
          <div className="h-2 bg-gradient-to-r from-[#231d19] via-[#52463c] to-[#191410] border-t border-black/60" />
        </div>

        <div className="mt-2 text-center w-[108px]">
          <div className="text-[11px] font-medium text-[#f4ece0] truncate group-hover:text-[#f8d47b]">
            {roll.title}
          </div>
          <div className="font-mono text-[10px] tabular-nums text-[#a69987]">
            {isLoaded ? 'In Orb' : holdProgress > 0 ? 'Loading…' : `${roll.frames.length} / ${MAX_FRAMES_PER_ROLL}`}
          </div>
        </div>
      </button>

      {/* Edit Canister trigger */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onManage(roll);
        }}
        aria-label={`Edit canister ${roll.title}`}
        title="Edit canister & photo effects"
        className="mt-0.5 flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono text-[#a69987] hover:text-[#f8d47b] hover:bg-white/[0.06] transition-colors cursor-pointer"
      >
        <Pencil className="w-2.5 h-2.5" />
        Edit
      </button>
    </motion.div>
  );
};

interface TimeTheaterSectionProps {
  filmRolls: FilmRoll[];
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onOpenCreateRoll: () => void;
  onManageRoll: (roll: FilmRoll) => void;
}

export const TimeTheaterSection: React.FC<TimeTheaterSectionProps> = ({
  filmRolls,
  resolveMedia,
  onOpenCreateRoll,
  onManageRoll,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [inTheaterView, setInTheaterView] = useState(false);
  // STRICT: Collapsible Film Rolls drawer starts CLOSED by default!
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [loadedRollId, setLoadedRollId] = useState<string | null>(null);
  const [loadingRollId, setLoadingRollId] = useState<string | null>(null);
  const [orbPhase, setOrbPhase] = useState<'closed' | 'opening' | 'inserting' | 'closing'>('closed');
  const [isPlaying, setIsPlaying] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);
  const [orbDragOver, setOrbDragOver] = useState(false);
  const [reactionPulse, setReactionPulse] = useState(0);
  const loadTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      loadTimersRef.current.forEach((id) => window.clearTimeout(id));
      loadTimersRef.current = [];
    };
  }, []);

  const loadedRoll = filmRolls.find((r) => r.id === loadedRollId) ?? null;
  const activeFrame =
    loadedRoll && loadedRoll.frames.length > 0
      ? loadedRoll.frames[Math.min(frameIndex, loadedRoll.frames.length - 1)]
      : null;
  const activeFrameUrl = useResolvedMediaUrl(activeFrame?.mediaKey, resolveMedia);
  const loadingRollObj = filmRolls.find((r) => r.id === loadingRollId) ?? null;

  // Show the right-edge collapsed toggle tab ONLY when scrolled into Time Theater
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.18;
        setInTheaterView(visible);
        if (!visible) setDrawerOpen(false);
      },
      { threshold: [0, 0.18, 0.4, 0.75] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // 3-beat choreography: 1) Orb opens, 2) Canister glides in slowly, 3) Lid closes
  const triggerLoadRoll = useCallback(
    (rollId: string) => {
      if (loadingRollId || rollId === loadedRollId) return;
      const target = filmRolls.find((r) => r.id === rollId);
      if (!target) return;

      setIsPlaying(false);
      setLoadingRollId(rollId);
      setOrbPhase('opening');
      playTvaSound('orb');

      loadTimersRef.current.forEach((id) => window.clearTimeout(id));
      loadTimersRef.current = [];

      // Beat 2: after lid opens (380ms), canister glides slowly into the front chamber (1550ms)
      const t1 = window.setTimeout(() => {
        setOrbPhase('inserting');
      }, 380);

      // Beat 3: once canister is seated inside (1930ms), close the front lid smoothly (450ms)
      const t2 = window.setTimeout(() => {
        setOrbPhase('closing');
      }, 1930);

      // Finish sealing (2380ms) and start playback
      const t3 = window.setTimeout(() => {
        setOrbPhase('closed');
        setLoadedRollId(rollId);
        setFrameIndex(0);
        setIsPlaying(target.frames.length > 0);
        setReactionPulse((p) => p + 1);
        setLoadingRollId(null);
        loadTimersRef.current = [];
      }, 2380);

      loadTimersRef.current = [t1, t2, t3];
    },
    [filmRolls, loadedRollId, loadingRollId]
  );

  const handleNext = useCallback(() => {
    if (!loadedRoll || loadedRoll.frames.length === 0) return;
    setFrameIndex((prev) => (prev + 1) % loadedRoll.frames.length);
    setReactionPulse((p) => p + 1);
  }, [loadedRoll]);

  const handlePrev = useCallback(() => {
    if (!loadedRoll || loadedRoll.frames.length === 0) return;
    setFrameIndex((prev) => (prev - 1 + loadedRoll.frames.length) % loadedRoll.frames.length);
    setReactionPulse((p) => p + 1);
  }, [loadedRoll]);

  const handleEject = () => {
    setIsPlaying(false);
    setLoadedRollId(null);
    setFrameIndex(0);
  };

  // Auto-advance photos gently while playing (videos let user control playback)
  useEffect(() => {
    if (!isPlaying || !loadedRoll || loadedRoll.frames.length < 2) return;
    if (activeFrame?.mediaType === 'video') return;
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % loadedRoll.frames.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isPlaying, loadedRoll, activeFrame?.mediaType]);

  // Keyboard navigation when a roll is loaded
  useEffect(() => {
    if (!loadedRoll) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === ' ' && inTheaterView) {
        e.preventDefault();
        setIsPlaying((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [loadedRoll, inTheaterView, handleNext, handlePrev]);

  const photoEffect =
    activeFrame && activeFrame.mediaType === 'image' ? activeFrame.photoEffect || 'none' : 'none';

  return (
    <section
      ref={sectionRef}
      id="time-theater-section"
      aria-label="Time Theater"
      className="relative isolate z-10 min-h-screen w-full scroll-mt-16 tva-theater-wall px-6 md:px-10 py-8 md:py-9 overflow-hidden"
    >
      {/* Architectural Time Theater wall graphic inspired by Loki Room 25, framed cleanly beside the screen */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none hidden lg:flex items-center gap-3 absolute left-6 top-48 opacity-28"
      >
        <span className="font-display font-bold text-[152px] leading-none text-[#d96226] tracking-tighter">
          25
        </span>
        <span
          className="font-mono text-base tracking-[0.26em] text-[#e8dccb]"
          style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
        >
          time theater
        </span>
      </div>

      {/* Section Header */}
      <div className="relative z-10 max-w-[1260px] mx-auto flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <div className="text-xs font-mono text-[#ef7835] tracking-wide">
            TVA Memory Projection · {filmRolls.length} canister{filmRolls.length === 1 ? '' : 's'} · max {MAX_FRAMES_PER_ROLL} items each
          </div>
          <h2 className="mt-0.5 font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#f4ece0]">
            Time Theater
          </h2>
          <p className="mt-0.5 text-xs md:text-sm text-[#b8ab98] max-w-xl">
            Hold a canister for 0.8s, click, or drag it onto the retro-orange Projector Orb to screen your memories while Loki and Mobius watch.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateRoll}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Film Canister
        </button>
      </div>

      {/* Theater Stage: Large Projection Screen -> Light Beam -> Tulip Desk + Orb + Loki & Mobius */}
      <div className="relative z-10 max-w-[1160px] mx-auto flex flex-col items-center">
        {/* 1. Large Cinematic Projection Screen (sized so Screen + Beam + Characters + Orb + Desk fit in 1440x900) */}
        <div className="w-full max-w-[660px] rounded-2xl bg-[#1b140f] p-2.5 md:p-3 border border-[#d96226]/35 shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
          <div className="relative aspect-[16/9] w-full rounded-xl bg-[#080605] border-[3px] border-[#0f0b08] overflow-hidden flex items-center justify-center shadow-[inset_0_0_50px_rgba(0,0,0,0.9)]">
            {!loadedRoll ? (
              <div className="text-center px-6 space-y-3">
                <div className="w-16 h-16 mx-auto rounded-full tva-orb-sphere opacity-45" />
                <p className="font-display text-xl text-[#efe5d5]">Theater Standby</p>
                <p className="text-xs text-[#a69987] max-w-sm mx-auto">
                  Insert any film canister into the orange Projector Orb on the desk below to begin screening.
                </p>
              </div>
            ) : !activeFrame ? (
              <div className="text-center px-6 space-y-3">
                <p className="font-display text-lg text-[#efe5d5]">{loadedRoll.title} is empty</p>
                <button
                  type="button"
                  onClick={() => onManageRoll(loadedRoll)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Add Photos / Videos
                </button>
              </div>
            ) : activeFrame.mediaType === 'video' ? (
              /* Videos always play cleanly in original format — zero retro photo filters */
              activeFrameUrl ? (
                <video
                  key={activeFrame.id}
                  src={activeFrameUrl}
                  controls
                  autoPlay={isPlaying}
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <div className="text-xs text-[#a69987]">Streaming memory reel…</div>
              )
            ) : activeFrameUrl ? (
              <div className="relative w-full h-full overflow-hidden bg-black flex items-center justify-center">
                <motion.img
                  key={activeFrame.id}
                  initial={{ opacity: 0.25, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                  src={activeFrameUrl}
                  alt={activeFrame.name}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-contain ${
                    photoEffect === 'digicam'
                      ? 'photo-effect-digicam'
                      : photoEffect === 'old-film'
                      ? 'photo-effect-old-film old-film-flicker'
                      : ''
                  }`}
                />

                {/* Per-Photo Effect Overlays (Strictly Photos Only) */}
                {photoEffect === 'digicam' && (
                  <>
                    <div className="pointer-events-none absolute inset-0 grain-overlay opacity-25 mix-blend-overlay" />
                    <div
                      className="pointer-events-none absolute bottom-4 right-5 font-mono text-sm md:text-base font-semibold tracking-widest text-[#ff7338] drop-shadow-[0_0_8px_rgba(255,90,30,0.8)] tabular-nums"
                      aria-label="Digicam date stamp"
                    >
                      {formatDigicamStamp(activeFrame.capturedAt)}
                    </div>
                  </>
                )}

                {photoEffect === 'old-film' && (
                  <>
                    <div className="pointer-events-none absolute inset-0 grain-overlay opacity-35 mix-blend-soft-light" />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(ellipse at center, transparent 48%, rgba(18,10,4,0.72) 100%)',
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 w-24"
                      style={{
                        background:
                          'linear-gradient(90deg, rgba(239,120,53,0.28) 0%, rgba(242,185,73,0.08) 45%, transparent 100%)',
                      }}
                    />
                  </>
                )}
              </div>
            ) : (
              <div className="text-xs text-[#a69987]">Loading frame…</div>
            )}

            {/* Subtle glass CRT scanline finish over the screen */}
            <div className="pointer-events-none absolute inset-0 tva-crt-overlay opacity-20" />
          </div>

          {/* Screen Control Deck beneath the viewport */}
          <div className="mt-3 px-2 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-[#f4ece0] truncate">
                <span className="font-semibold truncate">
                  {activeFrame ? activeFrame.name : loadedRoll ? loadedRoll.title : 'Ready for canister'}
                </span>
                {activeFrame && activeFrame.mediaType === 'image' && photoEffect !== 'none' && (
                  <span className="font-mono text-[10px] text-[#f2b949] shrink-0">
                    · {photoEffect === 'digicam' ? 'Digicam' : 'Old Film'}
                  </span>
                )}
                {activeFrame?.mediaType === 'video' && (
                  <span className="font-mono text-[10px] text-[#3ed486] shrink-0">· Video</span>
                )}
              </div>
              {activeFrame?.caption && (
                <div className="text-[11px] text-[#a69987] truncate">{activeFrame.caption}</div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                data-testid="theater-frame-counter"
                className="px-2.5 py-1 rounded bg-[#0c0907] border border-[#f2b949]/30 font-mono text-xs tabular-nums text-[#f8d47b]"
              >
                {loadedRoll
                  ? formatFrameCounter(frameIndex, loadedRoll.frames.length, MAX_FRAMES_PER_ROLL)
                  : '00 / 50'}
              </span>

              <button
                type="button"
                onClick={handlePrev}
                disabled={!loadedRoll || loadedRoll.frames.length < 2}
                aria-label="Previous frame"
                className="p-1.5 rounded-lg bg-[#251c16] text-[#f4ece0] hover:bg-[#33261d] border border-white/[0.08] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsPlaying((v) => !v)}
                disabled={!loadedRoll || loadedRoll.frames.length === 0}
                aria-label={isPlaying ? 'Pause projection' : 'Play projection'}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] disabled:opacity-35 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Pause' : 'Play'}
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={!loadedRoll || loadedRoll.frames.length < 2}
                aria-label="Next frame"
                className="p-1.5 rounded-lg bg-[#251c16] text-[#f4ece0] hover:bg-[#33261d] border border-white/[0.08] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {loadedRoll && (
                <>
                  <button
                    type="button"
                    onClick={() => onManageRoll(loadedRoll)}
                    className="px-2.5 py-1.5 rounded-lg text-xs text-[#d6c9b8] hover:text-[#f8d47b] border border-white/[0.1] cursor-pointer whitespace-nowrap"
                  >
                    Edit Roll
                  </button>
                  <button
                    type="button"
                    onClick={handleEject}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#ffbe94] hover:bg-[#2a150e] border border-[#ef7835]/40 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUpFromLine className="w-3.5 h-3.5" />
                    Eject
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 2. Subtle Projection Beam from Orb up onto the Screen */}
        <div className="relative w-full max-w-[540px] h-10 flex items-end justify-center pointer-events-none">
          <AnimatePresence>
            {loadedRoll && (
              <motion.div
                initial={{ opacity: 0, scaleY: 0.4 }}
                animate={{ opacity: isPlaying ? 0.55 : 0.25, scaleY: 1 }}
                exit={{ opacity: 0, scaleY: 0.3 }}
                transition={{ duration: 0.4 }}
                style={{
                  transformOrigin: 'bottom center',
                  clipPath: 'polygon(0% 0%, 100% 0%, 56% 100%, 44% 100%)',
                  background:
                    'linear-gradient(0deg, rgba(242,185,73,0.45) 0%, rgba(239,120,53,0.18) 55%, rgba(248,212,123,0.04) 100%)',
                }}
                className="w-full h-16 -mb-5"
              />
            )}
          </AnimatePresence>

        </div>

        {/* 3. Mid-Century TVA Desk with Retro-Orange Projector Orb + Loki & Mobius */}
        <div className="relative w-full max-w-[700px] flex flex-col items-center -mt-1">
          {/* Seated characters flanking the glowing orange Orb looking up at the screen */}
          <div className="w-full flex items-end justify-center gap-10 sm:gap-18 -mb-2 relative z-20">
            <div className="flex items-end scale-90 origin-bottom">
              <MiniTheaterMobius isWatching={Boolean(loadedRoll && isPlaying)} pulseKey={reactionPulse} />
            </div>

            {/* Iconic Glossy Retro-Orange Spherical TVA Projector Orb (Drop target!) */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setOrbDragOver(true);
              }}
              onDragLeave={() => setOrbDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOrbDragOver(false);
                const droppedId = e.dataTransfer.getData('text/plain');
                if (droppedId) triggerLoadRoll(droppedId);
              }}
              data-testid="projector-orb"
              className={`relative flex flex-col items-center pb-0.5 transition-transform duration-200 ${
                orbDragOver ? 'scale-110' : ''
              }`}
            >
              {/* Glossy Orange Sphere with Front-Opening Canister Portal */}
              <button
                type="button"
                onClick={() => {
                  if (loadedRoll) {
                    setIsPlaying((v) => !v);
                  } else if (filmRolls.length > 0) {
                    setDrawerOpen(true);
                  }
                }}
                aria-label={loadedRoll ? 'Toggle Time Theater playback' : 'Projector Orb — drop or choose a film canister'}
                className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full cursor-pointer overflow-hidden transition-all ${
                  loadedRoll ? 'tva-orb-sphere-active' : 'tva-orb-sphere'
                } ${orbDragOver ? 'ring-4 ring-[#f8d47b]' : ''}`}
              >
                {/* Crisp studio specular highlight */}
                <span className="absolute top-2.5 left-4 w-6 h-3.5 rounded-full bg-white/45 -rotate-28 blur-[1px] pointer-events-none" />
                <span className="absolute top-5 left-3.5 w-2 h-2 rounded-full bg-white/55 pointer-events-none" />

                {/* Front circular iris chamber — opens first, waits while canister enters, then closes */}
                <motion.div
                  initial={false}
                  animate={{
                    scale:
                      orbPhase === 'opening' || orbPhase === 'inserting' || orbDragOver
                        ? 1
                        : orbPhase === 'closing'
                        ? 0.72
                        : loadedRoll
                        ? 0.58
                        : 0.36,
                    opacity:
                      orbPhase === 'opening' || orbPhase === 'inserting' || orbPhase === 'closing' || orbDragOver
                        ? 1
                        : loadedRoll
                        ? 0.92
                        : 0.25,
                  }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <div
                    className={`relative w-11 h-11 sm:w-13 sm:h-13 rounded-full overflow-hidden flex items-center justify-center border-2 transition-colors ${
                      orbPhase === 'opening' || orbPhase === 'inserting' || orbPhase === 'closing' || orbDragOver
                        ? 'bg-[#120904] border-[#f8d47b] shadow-[inset_0_0_16px_rgba(242,185,73,0.75)]'
                        : 'bg-[#fff3cc]/20 border-[#fff3cc]/70'
                    }`}
                  >
                    {/* Left & right parting front hatch doors */}
                    <motion.span
                      initial={false}
                      animate={{
                        x:
                          orbPhase === 'opening' || orbPhase === 'inserting' || orbDragOver
                            ? '-105%'
                            : '0%',
                      }}
                      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-[#d95b1a] to-[#f07d34] border-r border-black/30"
                    />
                    <motion.span
                      initial={false}
                      animate={{
                        x:
                          orbPhase === 'opening' || orbPhase === 'inserting' || orbDragOver
                            ? '105%'
                            : '0%',
                      }}
                      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-[#c84d14] to-[#e9732c] border-l border-black/30"
                    />
                  </div>
                </motion.div>
              </button>

              {/* Front-Entry Canister Animation: waits while lid opens, then glides slowly inside before lid closes */}
              <AnimatePresence>
                {loadingRollObj && (orbPhase === 'opening' || orbPhase === 'inserting') && (
                  <motion.div
                    key={`front-insert-${loadingRollObj.id}`}
                    initial={{ y: 92, x: 0, scale: 1.05, opacity: 1 }}
                    animate={
                      orbPhase === 'opening'
                        ? { y: 74, x: 0, scale: 1.02, opacity: 1 }
                        : { y: -6, x: 0, scale: 0.28, opacity: 0.9 }
                    }
                    exit={{ scale: 0.14, opacity: 0 }}
                    transition={
                      orbPhase === 'opening'
                        ? { duration: 0.36, ease: 'easeOut' }
                        : { duration: 1.5, ease: [0.25, 0.1, 0.25, 1] }
                    }
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 w-10 h-13 rounded-sm border border-[#f8d47b]/70 shadow-[0_0_24px_rgba(242,185,73,0.65)] overflow-hidden flex flex-col"
                    style={{
                      background: `linear-gradient(120deg, ${loadingRollObj.canisterColor} 0%, #241a13 100%)`,
                    }}
                  >
                    <span className="h-2 w-full bg-[#1a1410] border-b border-white/15 shrink-0" />
                    <span className="flex-1 flex items-center justify-center px-0.5">
                      <span className="w-full h-3 rounded-[1px] bg-black/35 border-y border-white/20" />
                    </span>
                    <span className="h-2 w-full bg-[#14100d] border-t border-white/10 shrink-0" />
                  </motion.div>
                )}
              </AnimatePresence>
              {/* Curved Cream Cradle Base (matching the Loki Time Theater orb stand) */}
              <div className="w-18 sm:w-20 h-5 -mt-3.5 rounded-b-2xl bg-gradient-to-b from-[#ebe2d3] to-[#b5aa98] border border-black/40 shadow-lg" />
            </div>

            <div className="flex items-end scale-90 origin-bottom">
              <MiniTheaterLoki isWatching={Boolean(loadedRoll && isPlaying)} pulseKey={reactionPulse} />
            </div>
          </div>

          {/* Mid-century Tulip Table Top */}
          <div className="w-full h-3.5 rounded-full bg-gradient-to-b from-[#4a3525] via-[#2c1e14] to-[#17100b] border border-[#f2b949]/25 shadow-[0_12px_28px_rgba(0,0,0,0.85)] relative z-10" />

          {/* Clean Character & Orb Labels positioned cleanly BELOW the tabletop bar (zero overlap!) */}
          <div className="w-full grid grid-cols-3 items-center pt-2 px-4 sm:px-14 text-center relative z-20">
            <span className="font-mono text-[10.5px] text-[#a69987]">Mobius</span>
            <span className="font-mono text-[10.5px] text-[#f2b949] truncate">
              {orbDragOver
                ? 'Drop to Load'
                : loadedRoll
                ? `Rolling: ${loadedRoll.title}`
                : 'Projector Orb'}
            </span>
            <span className="font-mono text-[10.5px] text-[#a69987]">Loki</span>
          </div>

          <div className="w-11 h-8 mt-1 bg-gradient-to-r from-[#1a130e] via-[#403024] to-[#17100b] rounded-b-sm" />
          <div className="w-52 h-2.5 rounded-full bg-gradient-to-b from-[#33261d] to-[#120d09] border border-white/[0.08]" />
        </div>

        {/* 4. Editable Film Canisters on/beside the Theater Desk */}
        <div className="w-full max-w-[920px] mt-8 pt-5 border-t border-[#f2b949]/15">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <h3 className="text-sm font-semibold text-[#f4ece0]">Canisters on Desk</h3>
            <span className="font-mono text-[11px] text-[#a69987]">
              Hold 1.6s, click, or drag onto the orange Orb
            </span>
          </div>

          {filmRolls.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-[#d96226]/35 text-center space-y-3">
              <p className="text-xs text-[#a69987]">No canisters on the desk yet.</p>
              <button
                type="button"
                onClick={onOpenCreateRoll}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] cursor-pointer"
              >
                Create First Canister
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-start justify-center sm:justify-start gap-6">
              {filmRolls.map((roll) => (
                <DeskCanister
                  key={roll.id}
                  roll={roll}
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

      {/* 5. Collapsible Right-Edge Film Rolls Drawer (HIDDEN above on Timeline, CLOSED by default!) */}
      <AnimatePresence>
        {inTheaterView && !drawerOpen && (
          <motion.button
            type="button"
            data-testid="film-rolls-toggle-tab"
            aria-label={`Open Film Rolls list (${filmRolls.length})`}
            aria-expanded={false}
            onClick={() => setDrawerOpen(true)}
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 60, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed right-0 top-1/2 -translate-y-1/2 z-30 flex items-center gap-2 px-3 py-3 rounded-l-xl bg-[#1a130e]/95 border-y border-l border-[#d96226]/55 text-xs font-mono text-[#f8d47b] hover:bg-[#d96226] hover:text-[#fff8ef] shadow-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Film Rolls ({filmRolls.length})</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {inTheaterView && drawerOpen && (
          <motion.aside
            aria-label="Collapsible Film Rolls drawer"
            data-testid="film-rolls-drawer"
            initial={{ x: 260, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 260, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="fixed right-3 top-1/2 -translate-y-1/2 z-30 w-56 flex flex-col gap-1.5 bg-[#16110d]/96 border border-[#d96226]/45 rounded-2xl p-3 shadow-2xl"
          >
            <div className="px-1.5 pb-2 border-b border-white/[0.08] flex items-center justify-between">
              <span className="font-mono text-[11px] text-[#f2b949] tracking-wide">
                Film Rolls ({filmRolls.length})
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Collapse Film Rolls list"
                className="p-1 text-[#a69987] hover:text-[#f4ece0] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-1">
              {filmRolls.map((roll) => {
                const active = loadedRollId === roll.id;
                return (
                  <div
                    key={roll.id}
                    className={`rounded-lg transition-colors flex items-center gap-1 pr-1 ${
                      active
                        ? 'bg-[#d96226]/22 border border-[#ef7835]/60 text-[#f8d47b]'
                        : 'hover:bg-white/[0.06] text-[#e5d8c5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerLoadRoll(roll.id);
                        setDrawerOpen(false);
                      }}
                      className="flex-1 text-left px-2 py-2 flex items-center gap-2 min-w-0 cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-5 rounded-sm shrink-0"
                        style={{ backgroundColor: roll.canisterColor }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-medium truncate">{roll.title}</span>
                        <span className="block font-mono text-[9px] tabular-nums text-[#a69987]">
                          {roll.frames.length} / {MAX_FRAMES_PER_ROLL}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onManageRoll(roll)}
                      aria-label={`Edit ${roll.title}`}
                      className="p-1 text-[#a69987] hover:text-[#f8d47b] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onOpenCreateRoll();
              }}
              className="mt-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#f4ece0] hover:text-[#f8d47b] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              New Canister
            </button>
          </motion.aside>
        )}
      </AnimatePresence>
    </section>
  );
};
