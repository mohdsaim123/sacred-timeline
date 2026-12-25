import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  GitMerge,
  Maximize2,
  Plus,
  User,
  ZoomIn,
  ZoomOut,
  Compass,
} from 'lucide-react';
import {
  AvatarConfig,
  GoalNode,
  LifeRecord,
  StartingPointConfig,
  StorageStatus,
} from '../core/types';
import {
  PositionedGoalNode,
  computeConsolidationMetrics,
  computeTimelineLayout,
  detectOrphanBranches,
} from '../core/timelineMath';
import { ThreeModelBadge } from './ThreeModelBadge';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

interface GoalNodeButtonProps {
  pos: PositionedGoalNode;
  isSelected: boolean;
  onSelect: (goalId: string) => void;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
}

const GoalNodeButton: React.FC<GoalNodeButtonProps> = ({
  pos,
  isSelected,
  onSelect,
  resolveMedia,
}) => {
  const { goal, x, y, radius } = pos;
  const mediaUrl = useResolvedMediaUrl(goal.appearance.mediaKey, resolveMedia);
  const diameter = radius * 2;
  const completed = goal.milestones.filter((m) => m.completed).length;
  const total = goal.milestones.length;
  const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const strokeColor = goal.isUnmerged ? '#d97757' : goal.isPurpose ? '#f2c15a' : goal.appearance.accentColor || '#e5a93c';

  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2 group"
      style={{ left: x, top: y, zIndex: goal.isPurpose ? 25 : isSelected ? 22 : 15 }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(goal.id);
        }}
        aria-label={`Open goal: ${goal.title}, Rank ${goal.rank}`}
        className="relative flex items-center justify-center rounded-full cursor-pointer transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f2c15a]"
        style={{
          width: diameter,
          height: diameter,
          background: '#131217',
          boxShadow: goal.isPurpose
            ? '0 0 42px rgba(242, 193, 90, 0.35), inset 0 0 0 2px rgba(242, 193, 90, 0.9)'
            : goal.isUnmerged
            ? '0 0 24px rgba(217, 119, 87, 0.25), inset 0 0 0 1.5px rgba(217, 119, 87, 0.85)'
            : `0 0 20px rgba(229, 169, 60, ${0.12 + goal.completionRatio * 0.22}), inset 0 0 0 1.5px ${strokeColor}`,
        }}
      >
        {/* Outer SVG progress ring */}
        <svg
          className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none"
          viewBox="0 0 100 100"
        >
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={`${Math.PI * 92}`}
            strokeDashoffset={`${Math.PI * 92 * (1 - goal.completionRatio)}`}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>

        {/* Visual payload: Circular photo OR 3D model/preset */}
        {goal.appearance.type === 'photo' && mediaUrl ? (
          <img
            src={mediaUrl}
            alt={goal.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-full"
          />
        ) : goal.appearance.type === '3d-preset' || goal.appearance.type === '3d-glb' ? (
          <ThreeModelBadge
            presetId={goal.appearance.presetId || 'orbital-core'}
            glbUrl={goal.appearance.type === '3d-glb' ? mediaUrl : null}
            accentColor={strokeColor}
            size={Math.max(32, diameter - 4)}
          />
        ) : (
          <span className="font-display text-sm font-semibold text-[#f2c15a]">
            {goal.rank}
          </span>
        )}
      </button>

      {/* Clean unboxed typographic caption positioned away from the central spine */}
      <div
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-center ${
          goal.isPurpose
            ? 'top-[calc(100%+20px)] w-[260px]'
            : y < 380
            ? 'bottom-[calc(100%+16px)] w-[210px]'
            : 'top-[calc(100%+16px)] w-[210px]'
        }`}
      >
        <div className="font-mono text-[11px] tabular-nums text-[#b5afa4] tracking-wide">
          {goal.isPurpose
            ? 'Rank 1 · The Purpose'
            : goal.isUnmerged
            ? `Rank ${goal.rank} · Unmerged`
            : `Rank ${goal.rank} · ${completed}/${total} steps`}
        </div>
        <div
          className={`mt-0.5 leading-snug text-[#f4f1ea] ${
            goal.isPurpose
              ? 'font-display text-lg font-semibold text-[#f9e5b3]'
              : 'text-[13px] font-medium line-clamp-2'
          }`}
        >
          {goal.title}
        </div>
        {total > 0 && !goal.isPurpose && (
          <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#8f897e]">
            {progressPct}% consolidated
          </div>
        )}
      </div>
    </div>
  );
};

interface AvatarMarkerProps {
  x: number;
  y: number;
  avatar: AvatarConfig;
  celebrationSeq: number;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
}

const AvatarMarker: React.FC<AvatarMarkerProps> = ({
  x,
  y,
  avatar,
  celebrationSeq,
  resolveMedia,
}) => {
  const avatarUrl = useResolvedMediaUrl(avatar.mediaKey, resolveMedia);
  const [burstActive, setBurstActive] = useState(false);

  useEffect(() => {
    if (celebrationSeq === 0) return;
    setBurstActive(true);
    const t = window.setTimeout(() => setBurstActive(false), 1200);
    return () => window.clearTimeout(t);
  }, [celebrationSeq]);

  const particles = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        return { dx: Math.cos(angle) * 52, dy: Math.sin(angle) * 52 };
      }),
    []
  );

  return (
    <motion.div
      className="absolute z-30 -translate-x-1/2 -translate-y-full pointer-events-none"
      animate={{ left: x, top: y - 16 }}
      transition={{ type: 'spring', stiffness: 120, damping: 18 }}
      data-testid="timeline-avatar"
    >
      {/* Celebratory burst when a tiny milestone unlocks */}
      <AnimatePresence>
        {burstActive && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <motion.div
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: 2.3, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="w-12 h-12 rounded-full border-2 border-[#f2c15a]"
            />
            {particles.map((p, idx) => (
              <motion.span
                key={idx}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{ x: p.dx, y: p.dy, scale: 0.2, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 w-1.5 h-1.5 -ml-0.75 -mt-0.75 rounded-full bg-[#f2c15a]"
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Joyful bounce on milestone unlock */}
      <motion.div
        key={celebrationSeq}
        initial={celebrationSeq > 0 ? { y: 0, scale: 1 } : false}
        animate={
          celebrationSeq > 0
            ? { y: [0, -24, 0, -10, 0], scale: [1, 1.24, 0.95, 1.1, 1] }
            : { y: 0, scale: 1 }
        }
        transition={{ duration: 0.72, ease: 'easeOut' }}
        className="flex flex-col items-center"
      >
        <div className="w-11 h-11 rounded-full p-0.5 bg-[#f2c15a] shadow-[0_0_24px_rgba(242,193,90,0.65)] overflow-hidden">
          {avatar.mode === 'photo' && avatarUrl ? (
            <img
              src={avatarUrl}
              alt={avatar.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#141317] flex items-center justify-center">
              <ThreeModelBadge
                presetId={avatar.presetId || 'traveler-totem'}
                glbUrl={avatar.mode === '3d-glb' ? avatarUrl : null}
                size={40}
              />
            </div>
          )}
        </div>
        <div className="w-0.5 h-4 bg-gradient-to-b from-[#f2c15a] to-transparent" />
      </motion.div>
    </motion.div>
  );
};

interface SacredTimelineProps {
  lifeRecords: LifeRecord[];
  goals: GoalNode[];
  startingPoint: StartingPointConfig;
  avatar: AvatarConfig;
  storageStatus: StorageStatus;
  selectedGoalId: string | null;
  celebrationSeq: number;
  lastCelebrationText: string | null;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onSelectGoal: (goalId: string) => void;
  onAddRootGoal: () => void;
  onOpenArchive: () => void;
  onOpenStorage: () => void;
  onOpenAvatarModal: () => void;
  onRequestOrphanMerge: (goalId: string) => void;
  onScrollToCamera: () => void;
}

export const SacredTimeline: React.FC<SacredTimelineProps> = ({
  lifeRecords,
  goals,
  startingPoint,
  avatar,
  storageStatus,
  selectedGoalId,
  celebrationSeq,
  lastCelebrationText,
  resolveMedia,
  onSelectGoal,
  onAddRootGoal,
  onOpenArchive,
  onOpenStorage,
  onOpenAvatarModal,
  onRequestOrphanMerge,
  onScrollToCamera,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.76);
  const [pan, setPan] = useState({ x: -120, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);
  const [hoveredPast, setHoveredPast] = useState<LifeRecord | null>(null);

  const layout = useMemo(
    () => computeTimelineLayout(lifeRecords, goals, startingPoint),
    [lifeRecords, goals, startingPoint]
  );

  const orphans = useMemo(() => detectOrphanBranches(goals), [goals]);
  const metrics = useMemo(() => computeConsolidationMetrics(goals), [goals]);

  const fitTimeline = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1440;
    const vh = el.clientHeight || 720;
    const targetSpanX = layout.purposeX - layout.pastStartX + 420;
    const fitZoom = Math.min(0.92, Math.max(0.45, Math.min(vw / targetSpanX, vh / (layout.height + 60))));
    const centerWorldX = (layout.pastStartX + layout.purposeX) / 2;
    setZoom(fitZoom);
    setPan({
      x: vw / 2 - centerWorldX * fitZoom,
      y: vh / 2 - layout.centerY * fitZoom,
    });
  }, [layout.centerY, layout.pastStartX, layout.purposeX, layout.height]);

  const centerOnNow = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1440;
    const vh = el.clientHeight || 720;
    const targetZoom = 0.84;
    setZoom(targetZoom);
    setPan({
      x: vw * 0.36 - layout.startingPointX * targetZoom,
      y: vh / 2 - layout.centerY * targetZoom,
    });
  }, [layout.centerY, layout.startingPointX]);

  useEffect(() => {
    fitTimeline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setIsDragging(true);
    dragStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    setPan({
      x: dragStartRef.current.px + (e.clientX - dragStartRef.current.mx),
      y: dragStartRef.current.py + (e.clientY - dragStartRef.current.my),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Allow vertical scroll down to the Film Camera section naturally unless Ctrl/Meta held or Shift scrolling horizontally
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      return;
    }
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const factor = e.deltaY > 0 ? 0.92 : 1.08;
      setZoom((prev) => Math.max(0.38, Math.min(1.5, prev * factor)));
    } else {
      setPan((prev) => ({ x: prev.x - e.deltaX, y: prev.y }));
    }
  };

  const spineGlowOpacity = 0.25 + layout.consolidationRatio * 0.45;
  const spineStrokeWidth = 2.6 + layout.consolidationRatio * 2.8;

  return (
    <section
      id="sacred-timeline-section"
      aria-label="Sacred Timeline"
      className="relative w-full h-[calc(100vh-4rem)] min-h-[680px] cosmic-canvas overflow-hidden flex flex-col border-b border-white/[0.08]"
    >
      {/* Quiet workspace strip inside top of canvas */}
      <div className="relative z-20 px-6 md:px-10 pt-5 pb-3 flex flex-wrap items-end justify-between gap-6 pointer-events-none">
        <div className="pointer-events-auto">
          <div className="flex items-center gap-3 text-xs text-[#9a948a]">
            <span>{storageStatus.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {metrics.completedMilestones} / {metrics.totalMilestones} micro-steps unlocked
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {Math.round(layout.consolidationRatio * 100)}% unified
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#f4f1ea]">
            Your path converges into one purpose
          </h1>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onAddRootGoal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#18171c] text-[#f4f1ea] hover:bg-[#232129] border border-white/[0.1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#e5a93c]" />
            Add Goal
          </button>
          <button
            type="button"
            onClick={onOpenAvatarModal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#18171c] text-[#f4f1ea] hover:bg-[#232129] border border-white/[0.1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-[#e5a93c]" />
            Avatar
          </button>
          <button
            type="button"
            onClick={onOpenStorage}
            className="px-3 py-2 rounded-lg text-xs font-medium text-[#b5afa4] hover:text-[#f4f1ea] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect Vault
          </button>
        </div>
      </div>

      {/* Transient milestone unlock banner */}
      <AnimatePresence>
        {lastCelebrationText && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[#1c1a14] border border-[#e5a93c]/50 text-xs text-[#f9e5b3] shadow-lg pointer-events-none whitespace-nowrap"
          >
            {lastCelebrationText}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Zoom/Pan Canvas */}
      <div
        ref={viewportRef}
        data-testid="timeline-viewport"
        data-consolidation={layout.consolidationRatio.toFixed(2)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`relative flex-1 overflow-hidden select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Subtle coordinate grid hairlines */}
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="absolute inset-0 pointer-events-none"
          >
            <defs>
              <filter id="spineGlow" x="-20%" y="-80%" width="140%" height="260%">
                <feGaussianBlur stdDeviation="7" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <linearGradient id="spineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(180,170,152,0.18)" />
                <stop offset="35%" stopColor="rgba(229,169,60,0.8)" />
                <stop offset="100%" stopColor="#f8df9c" />
              </linearGradient>
            </defs>

            {/* Zone labels inside canvas */}
            <text
              x={layout.pastStartX}
              y={66}
              fill="rgba(154,148,138,0.65)"
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              Past Archive · {lifeRecords.length} records
            </text>
            <text
              x={layout.startingPointX + 46}
              y={66}
              fill="rgba(229,169,60,0.78)"
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              Future Roadmap · Branches converge into Purpose
            </text>

            {/* Soft axis hairline tick marks */}
            {Array.from({ length: Math.floor(layout.width / 180) }).map((_, i) => {
              const tx = i * 180;
              return (
                <line
                  key={tx}
                  x1={tx}
                  y1={layout.centerY - 8}
                  x2={tx}
                  y2={layout.centerY + 8}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Future branches & convergence paths */}
            {layout.branches.map((branch) => {
              if (branch.kind === 'spine') {
                return (
                  <g key={branch.id}>
                    <path
                      d={branch.pathD}
                      fill="none"
                      stroke="#e5a93c"
                      strokeOpacity={spineGlowOpacity}
                      strokeWidth={spineStrokeWidth + 8}
                      filter="url(#spineGlow)"
                    />
                    <path
                      d={branch.pathD}
                      fill="none"
                      stroke="url(#spineGradient)"
                      strokeWidth={spineStrokeWidth}
                      strokeLinecap="round"
                    />
                  </g>
                );
              }

              const isMerge = branch.kind === 'merge';
              const strokeOpacity = branch.isUnmerged
                ? 0.72
                : Math.min(0.95, 0.34 + branch.completionRatio * 0.56);
              const strokeWidth = Math.max(
                1.5,
                (branch.rank === 2 ? 2.6 : 1.7) + branch.completionRatio * 1.6
              );

              return (
                <path
                  key={branch.id}
                  d={branch.pathD}
                  fill="none"
                  stroke={branch.accentColor}
                  strokeOpacity={strokeOpacity}
                  strokeWidth={strokeWidth}
                  strokeDasharray={branch.isUnmerged ? '7 6' : isMerge ? 'none' : 'none'}
                  strokeLinecap="round"
                  style={{ transition: 'd 420ms ease, stroke-opacity 320ms ease, stroke-width 320ms ease' }}
                />
              );
            })}

            {/* Connector lines from past milestones to central spine */}
            {layout.pastNodes.map((p) => (
              <line
                key={`stem-${p.record.id}`}
                x1={p.x}
                y1={layout.centerY}
                x2={p.x}
                y2={p.y}
                stroke="rgba(244,241,234,0.22)"
                strokeWidth="1.2"
              />
            ))}
          </svg>

          {/* Past Life Archive milestone nodes */}
          {layout.pastNodes.map((p) => (
            <button
              key={p.record.id}
              type="button"
              onClick={onOpenArchive}
              onMouseEnter={() => setHoveredPast(p.record)}
              onMouseLeave={() => setHoveredPast(null)}
              onFocus={() => setHoveredPast(p.record)}
              onBlur={() => setHoveredPast(null)}
              style={{ left: p.x, top: p.y }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group z-10 focus-visible:outline-2 focus-visible:outline-[#e5a93c] rounded-md"
              aria-label={`Past record: ${p.record.title}`}
            >
              {p.side === 'top' && (
                <span className="mb-2 w-[150px] text-center text-[11px] leading-tight text-[#d8d3c9] group-hover:text-[#f4f1ea]">
                  <span className="block font-mono text-[10px] text-[#8f897e] tabular-nums">
                    {p.record.startDate.slice(0, 7)}
                  </span>
                  <span className="block font-medium line-clamp-2">{p.record.title}</span>
                </span>
              )}
              <span className="w-3.5 h-3.5 rounded-full bg-[#1a181f] border border-[#b7b0a2] group-hover:border-[#f2c15a] group-hover:bg-[#e5a93c] transition-colors" />
              {p.side === 'bottom' && (
                <span className="mt-2 w-[150px] text-center text-[11px] leading-tight text-[#d8d3c9] group-hover:text-[#f4f1ea]">
                  <span className="block font-medium line-clamp-2">{p.record.title}</span>
                  <span className="block font-mono text-[10px] text-[#8f897e] tabular-nums">
                    {p.record.startDate.slice(0, 7)}
                  </span>
                </span>
              )}
            </button>
          ))}

          {/* Starting Point Anchor ("Where I Stand Now") */}
          <button
            type="button"
            onClick={onOpenArchive}
            style={{ left: layout.startingPointX, top: layout.centerY }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f2c15a] rounded-full"
            aria-label="Starting Point: Where I Stand Now"
          >
            <div className="w-7 h-7 rounded-full bg-[#f4f1ea] border-[3px] border-[#e5a93c] shadow-[0_0_28px_rgba(242,193,90,0.65)] group-hover:scale-110 transition-transform" />
            <div className="mt-3 w-[170px] text-center pointer-events-none">
              <div className="font-mono text-[10px] text-[#e5a93c] tabular-nums">
                {layout.startingPointDate}
              </div>
              <div className="text-xs font-semibold text-[#f4f1ea]">
                {startingPoint.label || 'Where I Stand Now'}
              </div>
            </div>
          </button>

          {/* Tiny Custom Avatar marching along the Sacred Timeline */}
          <AvatarMarker
            x={layout.avatarX}
            y={layout.avatarY}
            avatar={avatar}
            celebrationSeq={celebrationSeq}
            resolveMedia={resolveMedia}
          />

          {/* Hierarchical Goal Nodes */}
          {layout.goalNodes.map((pos) => (
            <GoalNodeButton
              key={pos.goal.id}
              pos={pos}
              isSelected={selectedGoalId === pos.goal.id}
              onSelect={onSelectGoal}
              resolveMedia={resolveMedia}
            />
          ))}
        </div>

        {/* Past Milestone Hover Preview Card */}
        <AnimatePresence>
          {hoveredPast && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute left-6 bottom-6 z-30 max-w-sm bg-[#141317]/95 border border-white/[0.1] rounded-xl p-4 shadow-xl pointer-events-none"
            >
              <div className="text-[11px] font-mono text-[#a8a196] tabular-nums">
                {hoveredPast.startDate}
                {hoveredPast.endDate ? ` – ${hoveredPast.endDate}` : ''} · {hoveredPast.category}
              </div>
              <div className="mt-1 font-display text-base font-semibold text-[#f4f1ea]">
                {hoveredPast.title}
              </div>
              <div className="text-xs text-[#e5a93c]">{hoveredPast.organization}</div>
              {hoveredPast.description && (
                <p className="mt-1.5 text-xs text-[#c7c1b6] leading-relaxed line-clamp-3">
                  {hoveredPast.description}
                </p>
              )}
              {hoveredPast.impact && (
                <div className="mt-2 pt-2 border-t border-white/[0.06] text-[11px] text-[#9a948a]">
                  {hoveredPast.impact}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Orphaned branch notice (compact bottom-left above scroll hint) */}
        {orphans.length > 0 && !hoveredPast && (
          <div className="absolute left-6 bottom-6 z-30 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#1a1513]/95 border border-[#d97757]/45 text-xs">
            <GitMerge className="w-4 h-4 text-[#d97757] shrink-0" />
            <span className="text-[#eadfd9]">
              {orphans.length} unmerged branch{orphans.length > 1 ? 'es' : ''}: <strong>{orphans[0].title}</strong>
            </span>
            <button
              type="button"
              onClick={() => onRequestOrphanMerge(orphans[0].id)}
              className="px-2.5 py-1 rounded-md bg-[#d97757] text-[#0b0b0d] font-semibold hover:bg-[#e58c6e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Merge Branch
            </button>
          </div>
        )}

        {/* Bottom-right Timeline Navigation Controls */}
        <div className="absolute right-6 bottom-6 z-30 flex items-center gap-1.5 bg-[#141317]/92 border border-white/[0.1] rounded-xl p-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.38, Number((z - 0.1).toFixed(2))))}
            aria-label="Zoom out timeline"
            className="p-2 rounded-lg text-[#c7c1b6] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-[11px] tabular-nums text-[#9a948a] w-11 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
            aria-label="Zoom in timeline"
            className="p-2 rounded-lg text-[#c7c1b6] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-white/[0.1] mx-1" />
          <button
            type="button"
            onClick={centerOnNow}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#c7c1b6] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            Now
          </button>
          <button
            type="button"
            onClick={fitTimeline}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#c7c1b6] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit
          </button>
        </div>

        {/* Scroll down hint into The Film Camera */}
        <button
          type="button"
          onClick={onScrollToCamera}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 text-xs text-[#9a948a] hover:text-[#f2c15a] transition-colors cursor-pointer"
        >
          <span>Scroll to Film Camera</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
