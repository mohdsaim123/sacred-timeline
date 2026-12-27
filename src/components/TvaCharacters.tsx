import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TvaLowPolyFigure3D } from './TvaLowPolyFigure3D';

interface MiniLokiFigureProps {
  /** Incremented whenever a tiny milestone unlocks to trigger a happy reaction */
  celebrationSeq: number;
  size?: number;
}

/**
 * Option A: Stylized low-poly 3D Loki standing on the Initial Point
 * (and marching forward as tiny milestones unlock).
 */
export const MiniLokiFigure: React.FC<MiniLokiFigureProps> = ({
  celebrationSeq,
  size = 58,
}) => {
  const [reacting, setReacting] = useState(false);

  useEffect(() => {
    if (celebrationSeq === 0) return;
    setReacting(true);
    const t = window.setTimeout(() => setReacting(false), 1200);
    return () => window.clearTimeout(t);
  }, [celebrationSeq]);

  const sparkles = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const angle = (i / 10) * Math.PI * 2;
        return {
          dx: Math.cos(angle) * 44,
          dy: Math.sin(angle) * 44,
          color: i % 2 === 0 ? '#3ed486' : '#f8d47b',
        };
      }),
    []
  );

  const renderWidth = Math.round(size * 1.32);
  const renderHeight = Math.round(size * 1.56);

  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      {/* Celebratory emerald & gold temporal burst */}
      <AnimatePresence>
        {reacting && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
            <motion.div
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 2.4, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="w-12 h-12 rounded-full border-2 border-[#3ed486]"
            />
            {sparkles.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{ x: p.dx, y: p.dy, scale: 0.2, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-0.75 -mt-0.75 rounded-full"
                style={{ backgroundColor: p.color }}
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      <motion.div
        key={celebrationSeq}
        initial={celebrationSeq > 0 ? { y: 0, scale: 1 } : false}
        animate={
          reacting
            ? { y: [0, -18, 0, -8, 0], scale: [1, 1.12, 0.96, 1.06, 1] }
            : undefined
        }
        transition={{ duration: 0.78, ease: 'easeOut' }}
      >
        <TvaLowPolyFigure3D
          character="loki-timeline"
          width={renderWidth}
          height={renderHeight}
          celebrating={reacting}
          ariaLabel="Miniature low-poly 3D Loki"
        />
      </motion.div>
    </div>
  );
};

interface TheaterCharacterProps {
  /** Whether a film canister is actively rolling on the Time Theater screen */
  isWatching: boolean;
  /** Increment to give a subtle nod/reaction when advancing frames */
  pulseKey?: number;
}

/**
 * Option A: Stylized low-poly 3D Mobius seated at the left side
 * of the Time Theater desk, holding a glowing amber TemPad.
 */
export const MiniTheaterMobius: React.FC<TheaterCharacterProps> = ({
  isWatching,
  pulseKey = 0,
}) => {
  return (
    <TvaLowPolyFigure3D
      character="mobius-theater"
      width={112}
      height={132}
      isWatching={isWatching}
      pulseKey={pulseKey}
      ariaLabel="Miniature low-poly 3D Mobius watching the Time Theater screen"
    />
  );
};

/**
 * Option A: Stylized low-poly 3D Loki (TVA variant jacket) seated at the
 * right side of the Time Theater desk, looking up at the projection screen.
 */
export const MiniTheaterLoki: React.FC<TheaterCharacterProps> = ({
  isWatching,
  pulseKey = 0,
}) => {
  return (
    <TvaLowPolyFigure3D
      character="loki-theater"
      width={112}
      height={132}
      isWatching={isWatching}
      pulseKey={pulseKey}
      ariaLabel="Miniature low-poly 3D Loki watching the Time Theater screen"
    />
  );
};

interface TvaPruneEffectOverlayProps {
  label: string | null;
  mode: 'branch' | 'purpose';
}

/**
 * Brief glowing orange/amber + violet temporal disintegration overlay
 * triggered when pruning a subgoal branch or resetting the future timeline.
 */
export const TvaPruneEffectOverlay: React.FC<TvaPruneEffectOverlayProps> = ({
  label,
  mode,
}) => {
  const shards = useMemo(
    () =>
      Array.from({ length: mode === 'purpose' ? 28 : 16 }, (_, i) => ({
        x: ((i * 73) % 100) - 50,
        y: ((i * 41) % 80) - 40,
        rot: ((i * 59) % 180) - 90,
        delay: (i % 7) * 0.04,
        color: i % 3 === 0 ? '#9c5cff' : i % 2 === 0 ? '#ef7835' : '#f8d47b',
      })),
    [mode]
  );

  return (
    <AnimatePresence>
      {label && (
        <motion.div
          key={label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[70] pointer-events-none flex items-center justify-center overflow-hidden"
        >
          {/* Temporal amber-violet flash wash */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, mode === 'purpose' ? 0.55 : 0.34, 0], scale: [0.7, 1.4, 1.8] }}
            transition={{ duration: mode === 'purpose' ? 1.25 : 0.85, ease: 'easeOut' }}
            className="w-[70vw] h-[70vw] max-w-[900px] max-h-[900px] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(248,212,123,0.75) 0%, rgba(239,120,53,0.55) 38%, rgba(156,92,255,0.28) 68%, transparent 80%)',
            }}
          />

          {/* Disintegration ember shards */}
          {shards.map((s, idx) => (
            <motion.span
              key={idx}
              initial={{ x: 0, y: 0, scale: 1.2, opacity: 1, rotate: 0 }}
              animate={{
                x: s.x * 11,
                y: s.y * 8,
                scale: 0,
                opacity: 0,
                rotate: s.rot,
              }}
              transition={{ duration: mode === 'purpose' ? 1.0 : 0.72, delay: s.delay, ease: 'easeOut' }}
              className="absolute w-2.5 h-2.5 rounded-xs"
              style={{ backgroundColor: s.color }}
            />
          ))}

          {/* TVA reset confirmation stamp */}
          <motion.div
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: 1, opacity: [0, 1, 1, 0] }}
            transition={{ duration: mode === 'purpose' ? 1.25 : 0.85 }}
            className="absolute px-6 py-3 rounded-lg bg-[#140d0b]/92 border border-[#ef7835]/70 shadow-[0_0_40px_rgba(239,120,53,0.45)] text-center"
          >
            <div className="font-mono text-[11px] tracking-widest text-[#ef7835]">
              {mode === 'purpose' ? 'Timeline Reset · Future Pruned' : 'Variant Branch Pruned'}
            </div>
            <div className="mt-0.5 font-display text-base text-[#f4ece0]">{label}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
