import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface MiniLokiFigureProps {
  /** Incremented whenever a tiny milestone unlocks to trigger a happy reaction */
  celebrationSeq: number;
  size?: number;
}

/**
 * Cute animated chibi/miniature Loki standing directly on the Initial Point
 * (and marching forward as tiny milestones unlock).
 */
export const MiniLokiFigure: React.FC<MiniLokiFigureProps> = ({
  celebrationSeq,
  size = 54,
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

  return (
    <div className="relative flex flex-col items-center pointer-events-none select-none">
      {/* Celebratory emerald & gold temporal burst */}
      <AnimatePresence>
        {reacting && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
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

      {/* Idle breathing/bobbing via CSS keyframes + happy jump burst on milestone unlock */}
      <motion.div
        key={celebrationSeq}
        className={reacting ? undefined : 'tva-loki-idle'}
        initial={celebrationSeq > 0 ? { y: 0, scale: 1 } : false}
        animate={
          reacting
            ? { y: [0, -24, 0, -10, 0], scale: [1, 1.2, 0.94, 1.1, 1], rotate: [0, -8, 8, -4, 0] }
            : undefined
        }
        transition={{ duration: 0.78, ease: 'easeOut' }}
      >
        <svg
          width={size}
          height={size * 1.18}
          viewBox="0 0 64 76"
          fill="none"
          aria-label="Miniature Loki"
        >
          {/* Soft emerald-gold ground aura */}
          <ellipse cx="32" cy="70" rx="16" ry="4.5" fill="rgba(46,184,114,0.34)" />

          {/* Flowing emerald cape */}
          <path
            d="M21 44 L14 66 Q32 69 50 66 L43 44 Z"
            fill="#145435"
            stroke="#2eb872"
            strokeWidth="1.2"
          />

          {/* Tiny boots */}
          <rect x="24" y="61" width="6.5" height="7" rx="2.5" fill="#171412" />
          <rect x="33.5" y="61" width="6.5" height="7" rx="2.5" fill="#171412" />

          {/* Emerald & gold TVA-accented coat torso */}
          <path
            d="M22 41 Q32 37 42 41 L44 62 Q32 64 20 62 Z"
            fill="#1d7a4c"
            stroke="#f2b949"
            strokeWidth="1.2"
          />
          {/* Gold collar & central tunic stripe */}
          <path d="M27 40 L32 48 L37 40" stroke="#f8d47b" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="32" y1="48" x2="32" y2="62" stroke="#f2b949" strokeWidth="1.6" />
          {/* Tiny orange TVA lapel tag */}
          <rect x="36" y="46" width="4" height="2.4" rx="0.8" fill="#ef7835" />

          {/* Left waving arm */}
          <g className="tva-loki-wave">
            <path d="M22 44 L12 37" stroke="#1d7a4c" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="11" cy="36" r="3" fill="#f3d2bc" />
          </g>

          {/* Right arm */}
          <path d="M42 44 L48 53" stroke="#1d7a4c" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="49" cy="54" r="3" fill="#f3d2bc" />

          {/* Cute chibi head */}
          <circle cx="32" cy="27" r="14.5" fill="#f5d7c4" stroke="#2c1f18" strokeWidth="1.1" />

          {/* Sleek dark-black swept Loki hair */}
          <path
            d="M16.5 28 C15.5 14, 24 8.5, 32.5 9 C42 9.5, 48.5 15, 47.5 29 C46 25, 44 21, 41 19 C36 16, 26 17, 21 21 C19 23, 18 26, 16.5 28 Z"
            fill="#141317"
          />
          {/* Side hair locks */}
          <path d="M17.5 25 Q15.5 34 19 39" stroke="#141317" strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d="M46.5 25 Q48.5 34 45 39" stroke="#141317" strokeWidth="3.2" strokeLinecap="round" fill="none" />

          {/* Delicate iconic curved golden horns crown */}
          <path
            d="M21 18 Q32 14.5 43 18"
            stroke="#f2b949"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M26 15.8 C23.5 9.5, 17 5.5, 15.5 3.5 C19.5 6.8, 22.8 11, 24.4 16.2"
            fill="#f8d47b"
            stroke="#b57a14"
            strokeWidth="0.7"
          />
          <path
            d="M38 15.8 C40.5 9.5, 47 5.5, 48.5 3.5 C44.5 6.8, 41.2 11, 39.6 16.2"
            fill="#f8d47b"
            stroke="#b57a14"
            strokeWidth="0.7"
          />

          {/* Cute expressive eyes */}
          <circle cx="27" cy="27.5" r="2.1" fill="#1b2b22" />
          <circle cx="37" cy="27.5" r="2.1" fill="#1b2b22" />
          <circle cx="26.4" cy="26.8" r="0.75" fill="#ffffff" />
          <circle cx="36.4" cy="26.8" r="0.75" fill="#ffffff" />
          {/* Rosy cheeks */}
          <ellipse cx="22.8" cy="30.5" rx="2.1" ry="1.1" fill="rgba(232,122,102,0.38)" />
          <ellipse cx="41.2" cy="30.5" rx="2.1" ry="1.1" fill="rgba(232,122,102,0.38)" />
          {/* Mischievous tiny smile */}
          <path
            d={reacting ? 'M28 32 Q32 36.5 36 32' : 'M28.5 32.5 Q32 35 35.5 32.5'}
            stroke="#5e3a2d"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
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
 * Cute animated miniature Mobius seated at the left side of the Time Theater desk,
 * facing inward & looking up toward the big projection screen.
 */
export const MiniTheaterMobius: React.FC<TheaterCharacterProps> = ({
  isWatching,
  pulseKey = 0,
}) => {
  return (
    <div
      key={`mobius-${isWatching ? 'watch' : 'idle'}-${pulseKey}`}
      className={`select-none pointer-events-none ${isWatching ? 'tva-mobius-watch' : 'tva-mobius-idle'}`}
    >
      <svg width="88" height="114" viewBox="0 0 88 114" fill="none" aria-label="Miniature Mobius watching the Time Theater screen">
        {/* Mid-century wire chair back behind Mobius */}
        <path
          d="M14 58 Q10 80 18 98 L36 98"
          stroke="rgba(220,200,175,0.4)"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        {/* Warm brown tweed suit torso */}
        <path
          d="M24 56 Q39 48 56 58 L60 100 L22 100 Z"
          fill="#523724"
          stroke="#75523a"
          strokeWidth="1.2"
        />
        {/* Shirt V & mustard TVA tie */}
        <path d="M40 54 L49 54 L46 72 L40 54 Z" fill="#ebe2d3" />
        <path d="M44 55 L47 55 L46.5 72 L43.5 72 Z" fill="#d9a134" />
        {/* Arm resting toward desk */}
        <path d="M49 67 Q61 72 68 80" stroke="#523724" strokeWidth="10" strokeLinecap="round" fill="none" />
        <circle cx="70" cy="81" r="4.5" fill="#efd0b8" />

        {/* Head tilted slightly up looking at the big screen */}
        <g transform={isWatching ? 'rotate(-14 43 38)' : 'rotate(-6 43 38)'}>
          <circle cx="43" cy="36" r="17.5" fill="#f3d4be" stroke="#2d1f16" strokeWidth="1.2" />
          {/* Silver-grey swept-back hair */}
          <path
            d="M24 38 C23 21, 32 14, 44 15 C54 16, 61 23, 59 31 C56 26, 48 23, 40 24 C32 25, 29 30, 28 38 Z"
            fill="#b8b6b3"
          />
          <path d="M27 24 Q38 17 51 21" stroke="#dedcd8" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          {/* Eyes looking up/right toward the screen */}
          <circle cx="50" cy="34" r="2.1" fill="#2a2018" />
          <circle cx="50.6" cy="33.2" r="0.7" fill="#fff" />
          {/* Cute Mobius mustache */}
          <path d="M46 41 Q51 39 56 41.5" stroke="#9e9892" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          {/* Warm grin */}
          <path d="M47 44.5 Q51.5 47 55 44.5" stroke="#664030" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    </div>
  );
};

/**
 * Cute animated miniature Loki seated at the right side of the Time Theater desk,
 * facing inward & looking UP toward the big projection screen.
 */
export const MiniTheaterLoki: React.FC<TheaterCharacterProps> = ({
  isWatching,
  pulseKey = 0,
}) => {
  return (
    <div
      key={`theater-loki-${isWatching ? 'watch' : 'idle'}-${pulseKey}`}
      className={`select-none pointer-events-none ${isWatching ? 'tva-theater-loki-watch' : 'tva-theater-loki-idle'}`}
    >
      <svg width="88" height="114" viewBox="0 0 88 114" fill="none" aria-label="Miniature Loki watching the Time Theater screen">
        {/* Mid-century wire chair back behind Loki */}
        <path
          d="M74 58 Q78 80 70 98 L52 98"
          stroke="rgba(220,200,175,0.4)"
          strokeWidth="2.4"
          strokeLinecap="round"
          fill="none"
        />
        {/* Khaki TVA Variant jumpsuit blended with subtle emerald scarf/collar accent */}
        <path
          d="M64 56 Q49 48 32 58 L28 100 L66 100 Z"
          fill="#8c7a62"
          stroke="#5f5140"
          strokeWidth="1.2"
        />
        {/* Orange TVA trim + emerald lapel stripe */}
        <path d="M36 56 L47 54 L49 71 L38 71 Z" fill="#c7b296" />
        <path d="M40 55 L46 61" stroke="#2eb872" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M31 61 L42 54" stroke="#ef7835" strokeWidth="2.6" strokeLinecap="round" />
        {/* Arm resting on desk */}
        <path d="M39 67 Q27 72 20 80" stroke="#8c7a62" strokeWidth="10" strokeLinecap="round" fill="none" />
        <circle cx="18" cy="81" r="4.5" fill="#f3d4be" />

        {/* Head tilted slightly up looking left/up at the big screen */}
        <g transform={isWatching ? 'rotate(14 45 38)' : 'rotate(6 45 38)'}>
          <circle cx="45" cy="36" r="17.5" fill="#f5d7c4" stroke="#2d1f16" strokeWidth="1.2" />
          {/* Sleek dark swept-back hair */}
          <path
            d="M64 42 C66 21, 56 13, 44 14 C34 15, 27 22, 29 31 C32 25, 39 22, 47 23 C54 24, 57 32, 58 43 Z"
            fill="#141317"
          />
          <path d="M58 26 Q66 36 62 49" stroke="#141317" strokeWidth="4" strokeLinecap="round" fill="none" />
          {/* Subtle gold mini-horns headband glint */}
          <path
            d="M44 15.5 C46 10, 50 7.5, 51 6"
            stroke="#f2b949"
            strokeWidth="2.1"
            strokeLinecap="round"
            fill="none"
          />
          {/* Eye looking up/left toward the screen */}
          <circle cx="38" cy="34" r="2.1" fill="#182b20" />
          <circle cx="37.4" cy="33.2" r="0.7" fill="#fff" />
          {/* Small attentive smile */}
          <path d="M33 44 Q37.5 46.5 41 44" stroke="#664030" strokeWidth="1.4" strokeLinecap="round" fill="none" />
        </g>
      </svg>
    </div>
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
