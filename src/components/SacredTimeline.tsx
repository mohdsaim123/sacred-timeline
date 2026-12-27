import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  ChevronDown,
  Compass,
  GitMerge,
  Maximize2,
  Plus,
  Scissors,
  Target,
  User,
  ZoomIn,
  ZoomOut,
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
import { MiniLokiFigure } from './TvaCharacters';
import { FocusTodayPanel } from './FocusTodayPanel';
import { playTvaSound } from '../core/soundFx';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

interface GoalNodeButtonProps {
  pos: PositionedGoalNode;
  isSelected: boolean;
  isFocusedBranch: boolean;
  onSelect: (goalId: string) => void;
  onExpandBranch: (goalId: string) => void;
  onPruneBranch: (goalId: string, title: string) => void;
  resolveMedia: (key: string | undefined) => Promise<string | null>;
}

const GoalNodeButton: React.FC<GoalNodeButtonProps> = ({
  pos,
  isSelected,
  isFocusedBranch,
  onSelect,
  onExpandBranch,
  onPruneBranch,
  resolveMedia,
}) => {
  const { goal, x, y, radius, hiddenChildCount } = pos;
  const mediaUrl = useResolvedMediaUrl(goal.appearance.mediaKey, resolveMedia);
  const clickTimerRef = useRef<number | null>(null);
  const lastToggleAtRef = useRef<number>(0);
  useEffect(() => {
    return () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);
  const toggleExpandSafely = () => {
    if (goal.isPurpose) return;
    if (hiddenChildCount === 0 && !isFocusedBranch) return;
    const now = performance.now();
    if (now - lastToggleAtRef.current < 180) return;
    lastToggleAtRef.current = now;
    onExpandBranch(goal.id);
  };
  const diameter = radius * 2;
  const completed = goal.milestones.filter((m) => m.completed).length;
  const total = goal.milestones.length;
  const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const strokeColor = goal.isUnmerged
    ? '#ef7835'
    : goal.isPurpose
    ? '#f8d47b'
    : goal.appearance.accentColor || '#f2b949';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.5 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="absolute -translate-x-1/2 -translate-y-1/2 group"
      style={{ left: x, top: y, zIndex: goal.isPurpose ? 25 : isSelected ? 22 : 16 }}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (clickTimerRef.current !== null) {
            window.clearTimeout(clickTimerRef.current);
            clickTimerRef.current = null;
          }
          // Second (or later) click of a double-click: expand/collapse only, NEVER open the modal
          if (e.detail >= 2) {
            toggleExpandSafely();
            return;
          }
          // Wait 340ms (comfortable Windows/Chrome double-click window) before treating as single click
          clickTimerRef.current = window.setTimeout(() => {
            clickTimerRef.current = null;
            onSelect(goal.id);
          }, 340);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (clickTimerRef.current !== null) {
            window.clearTimeout(clickTimerRef.current);
            clickTimerRef.current = null;
          }
          toggleExpandSafely();
        }}
        aria-label={`Open goal: ${goal.title}, Rank ${goal.rank}. Single click to open, double click to expand or collapse child branches.`}
        className="relative flex items-center justify-center rounded-full cursor-pointer transition-transform duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8d47b]"
        style={{
          width: diameter,
          height: diameter,
          background: '#17120e',
          boxShadow: goal.isPurpose
            ? '0 0 46px rgba(248, 212, 123, 0.42), 0 0 18px rgba(217, 98, 38, 0.25), inset 0 0 0 2px rgba(248, 212, 123, 0.92)'
            : goal.isUnmerged
            ? '0 0 28px rgba(239, 120, 53, 0.32), inset 0 0 0 1.5px rgba(239, 120, 53, 0.88)'
            : `0 0 22px rgba(242, 185, 73, ${0.14 + goal.completionRatio * 0.28}), inset 0 0 0 1.5px ${strokeColor}`,
        }}
      >
        {/* Outer SVG progress ring */}
        <svg
          className="absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] -rotate-90 pointer-events-none"
          viewBox="0 0 100 100"
        >
          <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(244,236,224,0.1)" strokeWidth="2.6" />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={goal.completionRatio >= 1 ? '#2eb872' : strokeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={`${Math.PI * 92}`}
            strokeDashoffset={`${Math.PI * 92 * (1 - goal.completionRatio)}`}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>

        {/* Visual payload */}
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
          <span className="font-display text-sm font-semibold text-[#f8d47b]">{goal.rank}</span>
        )}
      </button>

      {/* Subtle camera badge when memory photos are attached */}
      {(goal.memoryPhotos?.length ?? 0) > 0 && (
        <span
          title={`${goal.memoryPhotos!.length} memory photo${goal.memoryPhotos!.length > 1 ? 's' : ''}`}
          className="pointer-events-none absolute -top-2 -left-2 z-20 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#131f18] border border-[#3ed486]/65 text-[9.5px] font-mono text-[#7cf0b4]"
        >
          <Camera className="w-2.5 h-2.5" />
          {goal.memoryPhotos!.length}
        </span>
      )}

      {/* Quick TVA Prune action on hover/focus for any subgoal (Rank 2+) */}
      {!goal.isPurpose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPruneBranch(goal.id, goal.title);
          }}
          title="Prune this branch"
          aria-label={`Prune branch: ${goal.title}`}
          className="absolute -top-2 -right-3 z-30 flex items-center gap-1 px-2 py-1 rounded-md bg-[#24120c] border border-[#ef7835]/70 text-[10px] font-mono text-[#ffbe94] hover:bg-[#d96226] hover:text-[#fff8ef] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer shadow-lg"
        >
          <Scissors className="w-2.5 h-2.5" />
          Prune
        </button>
      )}

      {/* Push button on node to explicitly expand/collapse nested child branches */}
      {!goal.isPurpose && (hiddenChildCount > 0 || isFocusedBranch) && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (clickTimerRef.current !== null) {
              window.clearTimeout(clickTimerRef.current);
              clickTimerRef.current = null;
            }
            onExpandBranch(goal.id);
          }}
          title={hiddenChildCount > 0 ? 'Expand nested branches (or double-click node)' : 'Collapse nested branches'}
          aria-label={hiddenChildCount > 0 ? `Expand ${hiddenChildCount} nested branches of ${goal.title}` : `Collapse branches of ${goal.title}`}
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-30 px-2.5 py-0.5 rounded-full bg-[#18241d] border border-[#2eb872]/70 text-[10px] font-mono text-[#7cf0b4] hover:bg-[#2eb872] hover:text-[#0c0a09] transition-colors whitespace-nowrap cursor-pointer shadow"
        >
          {hiddenChildCount > 0 ? `+${hiddenChildCount} nested` : 'Collapse'}
        </button>
      )}

      {/* Unboxed retro-bureaucratic caption positioned cleanly away from spine */}
      <div
        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-center ${
          goal.isPurpose
            ? 'top-[calc(100%+20px)] w-[300px]'
            : y < 380
            ? 'bottom-[calc(100%+18px)] w-[250px]'
            : 'top-[calc(100%+24px)] w-[250px]'
        }`}
      >
        <div className="font-mono text-[13px] tabular-nums text-[#cabba7] tracking-wide">
          {goal.isPurpose
            ? 'Rank 1 · The Purpose'
            : goal.isUnmerged
            ? `Rank ${goal.rank} · Unmerged Variant`
            : `Rank ${goal.rank} · ${completed}/${total} steps`}
        </div>
        <div
          className={`mt-0.5 leading-snug text-[#f4ece0] ${
            goal.isPurpose
              ? 'font-display text-[23px] font-semibold text-[#f8d47b]'
              : 'text-[16px] font-medium line-clamp-2'
          }`}
        >
          {goal.title}
        </div>
        {total > 0 && !goal.isPurpose && (
          <div className="mt-0.5 font-mono text-[12px] tabular-nums text-[#a69987]">
            {progressPct}% consolidated
          </div>
        )}
      </div>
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
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onAddRootGoal: () => void;
  onCreatePurpose: () => void;
  onPruneBranch: (goalId: string, title: string) => void;
  onOpenArchive: () => void;
  onOpenStorage: () => void;
  onOpenAvatarModal: () => void;
  onRequestOrphanMerge: (goalId: string) => void;
  onScrollToTheater: () => void;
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
  onToggleMilestone,
  onAddRootGoal,
  onCreatePurpose,
  onPruneBranch,
  onOpenArchive,
  onOpenStorage,
  onOpenAvatarModal,
  onRequestOrphanMerge,
  onScrollToTheater,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.68);
  const [pan, setPan] = useState({ x: -60, y: 0 });
  const [expandedBranchIds, setExpandedBranchIds] = useState<Set<string>>(() => new Set());
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);
  const [hoveredPast, setHoveredPast] = useState<LifeRecord | null>(null);
  const [focusOpen, setFocusOpen] = useState(false);

  const expandedIdsArray = useMemo(() => Array.from(expandedBranchIds), [expandedBranchIds]);

  const layout = useMemo(
    () =>
      computeTimelineLayout(lifeRecords, goals, startingPoint, {
        expandedBranchIds: expandedIdsArray,
      }),
    [lifeRecords, goals, startingPoint, expandedIdsArray]
  );

  // Loki walking & dramatic Season 2 finale coronation choreography
  const [lokiDisplayPos, setLokiDisplayPos] = useState<{ x: number; y: number }>(() => ({
    x: layout.avatarX,
    y: layout.avatarY,
  }));
  const [lokiWalking, setLokiWalking] = useState(false);
  const [lokiFacingDir, setLokiFacingDir] = useState<1 | -1>(1);
  const [lokiMoveDuration, setLokiMoveDuration] = useState(1.2);
  const [coronationPhase, setCoronationPhase] = useState<'idle' | 'marching' | 'conjuring' | 'enthroned'>(
    () => (layout.isLokiOnThrone ? 'enthroned' : 'idle')
  );
  const [showPurposeStamp, setShowPurposeStamp] = useState(false);

  const prevAvatarRef = useRef<{ x: number; y: number; onThrone: boolean; initialized: boolean }>({
    x: layout.avatarX,
    y: layout.avatarY,
    onThrone: layout.isLokiOnThrone,
    initialized: false,
  });
  const lokiTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      lokiTimersRef.current.forEach((id) => window.clearTimeout(id));
      lokiTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const prev = prevAvatarRef.current;
    if (!prev.initialized) {
      prevAvatarRef.current = {
        x: layout.avatarX,
        y: layout.avatarY,
        onThrone: layout.isLokiOnThrone,
        initialized: true,
      };
      setLokiDisplayPos({ x: layout.avatarX, y: layout.avatarY });
      setCoronationPhase(layout.isLokiOnThrone ? 'enthroned' : 'idle');
      return;
    }

    // Defer the walk until the goal modal closes so the user always sees Loki walk ON the timeline!
    if (selectedGoalId !== null) {
      return;
    }

    const dx = layout.avatarX - prev.x;
    const enteringThrone = !prev.onThrone && layout.isLokiOnThrone;
    const leavingThrone = prev.onThrone && !layout.isLokiOnThrone;

    if (Math.abs(dx) < 6 && !enteringThrone && !leavingThrone) {
      setLokiDisplayPos({ x: layout.avatarX, y: layout.avatarY });
      return;
    }

    lokiTimersRef.current.forEach((id) => window.clearTimeout(id));
    lokiTimersRef.current = [];

    const spineWalkY = layout.centerY - 12;

    if (enteringThrone) {
      // Dramatic 3-phase Season 2 Finale:
      // 1) Walk flat ON the golden timeline all the way to the Purpose node
      // 2) Ascend vertically & conjure the throne with shockwave burst
      // 3) Sit enthroned above the Purpose
      const marchMs = Math.min(2800, Math.max(1600, Math.abs(dx) * 3.2));
      const conjureMs = 1250;
      setLokiFacingDir(dx >= 0 ? 1 : -1);
      setLokiMoveDuration(marchMs / 1000);
      setLokiWalking(true);
      setCoronationPhase('marching');
      setShowPurposeStamp(false);
      setLokiDisplayPos({ x: layout.purposeX, y: spineWalkY });

      const t1 = window.setTimeout(() => {
        setLokiWalking(false);
        setCoronationPhase('conjuring');
        setShowPurposeStamp(true);
        setLokiDisplayPos({ x: layout.avatarX, y: layout.avatarY });
        playTvaSound('coronation');
      }, marchMs);

      const t2 = window.setTimeout(() => {
        setCoronationPhase('enthroned');
        setShowPurposeStamp(false);
        lokiTimersRef.current = [];
      }, marchMs + conjureMs);

      lokiTimersRef.current = [t1, t2];
    } else {
      // Walk strictly ON the golden timeline from old node to "Where I Stand Now"
      if (leavingThrone) setCoronationPhase('idle');
      setShowPurposeStamp(false);
      const durMs = Math.min(2400, Math.max(900, Math.abs(dx) * 3.0));
      setLokiFacingDir(dx >= 0 ? 1 : -1);
      setLokiMoveDuration(durMs / 1000);
      setLokiWalking(true);
      setLokiDisplayPos({ x: layout.avatarX, y: spineWalkY });

      const t = window.setTimeout(() => {
        setLokiWalking(false);
        setLokiDisplayPos({ x: layout.avatarX, y: layout.avatarY });
        lokiTimersRef.current = [];
      }, durMs);
      lokiTimersRef.current = [t];
    }

    prevAvatarRef.current = {
      x: layout.avatarX,
      y: layout.avatarY,
      onThrone: layout.isLokiOnThrone,
      initialized: true,
    };
  }, [layout.avatarX, layout.avatarY, layout.centerY, layout.isLokiOnThrone, layout.purposeX, selectedGoalId]);

  const orphans = useMemo(() => detectOrphanBranches(goals), [goals]);
  const metrics = useMemo(() => computeConsolidationMetrics(goals), [goals]);
  const hasPurpose = useMemo(() => goals.some((g) => g.isPurpose), [goals]);

  const fitTimeline = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1440;
    const vh = el.clientHeight || 700;
    const targetSpanX = (hasPurpose ? layout.purposeX : layout.startingPointX + 420) - layout.pastStartX + 380;
    const fitZoom = Math.min(0.84, Math.max(0.46, Math.min(vw / targetSpanX, vh / (layout.height + 20))));
    const centerWorldX = (layout.pastStartX + (hasPurpose ? layout.purposeX : layout.startingPointX + 260)) / 2;
    setZoom(fitZoom);
    setPan({
      x: vw / 2 - centerWorldX * fitZoom,
      y: vh / 2 - layout.centerY * fitZoom,
    });
  }, [hasPurpose, layout.centerY, layout.pastStartX, layout.purposeX, layout.startingPointX, layout.height]);

  const centerOnNow = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const vw = el.clientWidth || 1440;
    const vh = el.clientHeight || 700;
    const targetZoom = 0.96;
    setZoom(targetZoom);
    setPan({
      x: vw * 0.34 - layout.startingPointX * targetZoom,
      y: vh / 2 - layout.centerY * targetZoom,
    });
  }, [layout.centerY, layout.startingPointX]);

  const zoomAroundPoint = useCallback(
    (targetZoom: number, anchorX?: number, anchorY?: number) => {
      const el = viewportRef.current;
      const vw = el?.clientWidth || 1280;
      const vh = el?.clientHeight || 560;
      const ax = anchorX ?? vw / 2;
      const ay = anchorY ?? vh / 2;
      const clampedZ = Math.max(0.42, Math.min(1.45, Number(targetZoom.toFixed(3))));
      setZoom((prevZoom) => {
        if (Math.abs(clampedZ - prevZoom) < 0.001) return prevZoom;
        setPan((prevPan) => {
          const worldX = (ax - prevPan.x) / prevZoom;
          const worldY = (ay - prevPan.y) / prevZoom;
          const nextX = ax - worldX * clampedZ;
          const nextY = ay - worldY * clampedZ;
          const contentW = layout.width * clampedZ;
          const contentH = layout.height * clampedZ;
          const minX = Math.min(vw * 0.25 - contentW, -120);
          const maxX = vw * 0.72;
          const minY = Math.min(vh * 0.35 - contentH, -160);
          const maxY = Math.max(vh * 0.65, 200);
          return {
            x: Math.max(minX, Math.min(maxX, nextX)),
            y: Math.max(minY, Math.min(maxY, nextY)),
          };
        });
        return clampedZ;
      });
    },
    [layout.width, layout.height]
  );

  const focusBranch = useCallback(
    (goalId: string) => {
      setExpandedBranchIds((prev) => {
        const next = new Set(prev);
        if (next.has(goalId)) {
          next.delete(goalId);
        } else {
          next.add(goalId);
        }
        return next;
      });
    },
    []
  );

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

  const clampPan = useCallback(
    (nextX: number, nextY: number, currentZoom = zoom) => {
      const vw = viewportRef.current?.clientWidth || 1280;
      const vh = viewportRef.current?.clientHeight || 560;
      const contentW = layout.width * currentZoom;
      const contentH = layout.height * currentZoom;
      const minX = Math.min(vw * 0.25 - contentW, -120);
      const maxX = vw * 0.72;
      const minY = Math.min(vh * 0.35 - contentH, -160);
      const maxY = Math.max(vh * 0.65, 200);
      return {
        x: Math.max(minX, Math.min(maxX, nextX)),
        y: Math.max(minY, Math.min(maxY, nextY)),
      };
    },
    [layout.width, layout.height, zoom]
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const rawX = dragStartRef.current.px + (e.clientX - dragStartRef.current.mx);
    const rawY = dragStartRef.current.py + (e.clientY - dragStartRef.current.my);
    setPan(clampPan(rawX, rawY));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Allow natural page scroll down to the Time Theater unless Ctrl/Meta held or horizontal wheel
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      return;
    }
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const rect = e.currentTarget.getBoundingClientRect();
      const ax = e.clientX - rect.left;
      const ay = e.clientY - rect.top;
      const factor = e.deltaY > 0 ? 0.92 : 1.09;
      zoomAroundPoint(zoom * factor, ax, ay);
    } else {
      setPan((prev) => clampPan(prev.x - e.deltaX, prev.y));
    }
  };

  const spineStrokeWidth = 4.2 + layout.consolidationRatio * 2.8;
  const zoomTierLabel =
    expandedBranchIds.size > 0
      ? `${expandedBranchIds.size} branch${expandedBranchIds.size > 1 ? 'es' : ''} open`
      : 'Click · Double-click';

  return (
    <section
      id="sacred-timeline-section"
      aria-label="Sacred Timeline"
      className="relative isolate z-0 w-full h-[calc(100vh-4rem)] min-h-[580px] cosmic-canvas overflow-hidden flex flex-col border-b border-[#d96226]/30"
    >
      {/* Top workspace control strip */}
      <div className="relative z-20 px-6 md:px-10 pt-5 pb-3 flex flex-wrap items-end justify-between gap-6 pointer-events-none">
        <div className="pointer-events-auto">
          <div className="flex items-center gap-3 text-xs text-[#a69987]">
            <span className="font-mono text-[#ef7835]">TVA Temporal Monitor</span>
            <span aria-hidden="true">·</span>
            <span>{storageStatus.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {metrics.completedMilestones}/{metrics.totalMilestones} steps unlocked
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#f4ece0]">
            The Sacred Timeline
          </h1>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setFocusOpen((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              focusOpen
                ? 'bg-[#2a2115] border-[#f2b949]/60 text-[#f8d47b]'
                : 'bg-[#1d1612] text-[#f4ece0] hover:bg-[#2a201a] border-white/[0.1]'
            }`}
            title="Show next uncompleted milestones across active branches"
          >
            <Target className="w-3.5 h-3.5 text-[#f2b949]" />
            Focus
          </button>
          <button
            type="button"
            onClick={hasPurpose ? onAddRootGoal : onCreatePurpose}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1d1612] text-[#f4ece0] hover:bg-[#2a201a] border border-[#f2b949]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#f2b949]" />
            {hasPurpose ? 'Add Goal' : 'Set Purpose'}
          </button>
          <button
            type="button"
            onClick={onOpenAvatarModal}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#1d1612] text-[#f4ece0] hover:bg-[#2a201a] border border-white/[0.1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={`Avatar: ${avatar.name}`}
          >
            <User className="w-3.5 h-3.5 text-[#2eb872]" />
            <span className="capitalize">
              {(avatar.characterId || 'loki').replace(/-/g, ' ')}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenStorage}
            className="px-3 py-2 rounded-lg text-xs font-medium text-[#b8ab98] hover:text-[#f8d47b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Connect Vault
          </button>
        </div>
      </div>

      {/* Collapsible Focus Today Panel */}
      <AnimatePresence>
        {focusOpen && (
          <FocusTodayPanel
            goals={goals}
            onToggleMilestone={onToggleMilestone}
            onSelectGoal={(id) => {
              setFocusOpen(false);
              onSelectGoal(id);
            }}
            onClose={() => setFocusOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Transient milestone unlock banner */}
      <AnimatePresence>
        {lastCelebrationText && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="absolute top-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg bg-[#142019] border border-[#2eb872]/60 text-xs text-[#9df5c8] shadow-lg pointer-events-none whitespace-nowrap"
          >
            {lastCelebrationText}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Semantic-Zoom / Pan Timeline Canvas */}
      <div
        ref={viewportRef}
        data-testid="timeline-viewport"
        data-consolidation={layout.consolidationRatio.toFixed(2)}
        data-zoom-tier={expandedBranchIds.size > 0 ? 'expanded' : 'overview'}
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
          {/* SVG luminous Sacred Timeline spine + converging future branches */}
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="absolute inset-0 pointer-events-none"
          >
            <defs>
              <linearGradient id="tvaPastSpine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2eb872" stopOpacity="0.72" />
                <stop offset="55%" stopColor="#f2b949" stopOpacity="0.96" />
                <stop offset="100%" stopColor="#ffdfa0" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="tvaFutureSpine" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffdfa0" stopOpacity="0.92" />
                <stop offset="50%" stopColor="#f2b949" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#f8d47b" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Zone labels inside canvas */}
            <text
              x={layout.pastStartX - 30}
              y={74}
              fill="rgba(46,184,114,0.82)"
              fontSize="13"
              fontFamily="IBM Plex Mono, monospace"
            >
              Past Archive · {lifeRecords.length} Chronological Records
            </text>
            <text
              x={layout.startingPointX + 52}
              y={74}
              fill="rgba(242,185,73,0.86)"
              fontSize="13"
              fontFamily="IBM Plex Mono, monospace"
            >
              {hasPurpose
                ? avatar.timelineMessage?.trim() || 'For All Time. Always.'
                : 'Future Timeline Unwritten'}
            </text>

            {/* Thick luminous single line for the PAST timeline (layered glow strokes, zero heavy blur filter) */}
            <line
              x1={layout.pastStartX - 90}
              y1={layout.centerY}
              x2={layout.startingPointX}
              y2={layout.centerY}
              stroke="#d96226"
              strokeOpacity="0.14"
              strokeWidth={spineStrokeWidth + 32}
              strokeLinecap="round"
            />
            <line
              x1={layout.pastStartX - 90}
              y1={layout.centerY}
              x2={layout.startingPointX}
              y2={layout.centerY}
              stroke="#f2b949"
              strokeOpacity="0.24"
              strokeWidth={spineStrokeWidth + 16}
              strokeLinecap="round"
            />
            <line
              x1={layout.pastStartX - 90}
              y1={layout.centerY}
              x2={layout.startingPointX}
              y2={layout.centerY}
              stroke="url(#tvaPastSpine)"
              strokeWidth={spineStrokeWidth + 3.5}
              strokeLinecap="round"
            />

            {/* Luminous continuation spine from Initial Point toward Purpose */}
            {hasPurpose && (
              <>
                <line
                  x1={layout.startingPointX}
                  y1={layout.centerY}
                  x2={layout.purposeX}
                  y2={layout.centerY}
                  stroke="#d96226"
                  strokeOpacity={0.1 + layout.consolidationRatio * 0.1}
                  strokeWidth={spineStrokeWidth + 28}
                  strokeLinecap="round"
                />
                <line
                  x1={layout.startingPointX}
                  y1={layout.centerY}
                  x2={layout.purposeX}
                  y2={layout.centerY}
                  stroke="#f2b949"
                  strokeOpacity={0.18 + layout.consolidationRatio * 0.16}
                  strokeWidth={spineStrokeWidth + 12}
                  strokeLinecap="round"
                />
              </>
            )}
            <line
              x1={layout.startingPointX}
              y1={layout.centerY}
              x2={hasPurpose ? layout.purposeX : layout.startingPointX + 420}
              y2={layout.centerY}
              stroke="url(#tvaFutureSpine)"
              strokeOpacity={hasPurpose ? 0.62 + layout.consolidationRatio * 0.34 : 0.36}
              strokeWidth={hasPurpose ? spineStrokeWidth : 3}
              strokeDasharray={hasPurpose ? undefined : '10 10'}
              strokeLinecap="round"
            />

            {/* Converging future branches */}
            {layout.branches
              .filter((b) => b.kind !== 'spine')
              .map((branch) => {
                const strokeOpacity = branch.isUnmerged
                  ? 0.78
                  : Math.min(0.95, 0.38 + branch.completionRatio * 0.55);
                const strokeWidth = Math.max(
                  1.7,
                  (branch.rank === 2 ? 2.8 : 1.9) + branch.completionRatio * 1.6
                );
                return (
                  <path
                    key={branch.id}
                    d={branch.pathD}
                    fill="none"
                    stroke={branch.isUnmerged ? '#ef7835' : branch.accentColor}
                    strokeOpacity={strokeOpacity}
                    strokeWidth={strokeWidth}
                    strokeDasharray={branch.isUnmerged ? '7 6' : undefined}
                    strokeLinecap="round"
                    style={{ transition: 'd 420ms ease, stroke-opacity 320ms ease, stroke-width 320ms ease' }}
                  />
                );
              })}
          </svg>

          {/* Past Life Archive records aligned STRICTLY ON the single thick luminous line (y = centerY) */}
          {layout.pastNodes.map((p) => (
            <div
              key={p.record.id}
              style={{ left: p.x, top: layout.centerY }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
            >
              <button
                type="button"
                onClick={onOpenArchive}
                onMouseEnter={() => setHoveredPast(p.record)}
                onMouseLeave={() => setHoveredPast(null)}
                onFocus={() => setHoveredPast(p.record)}
                onBlur={() => setHoveredPast(null)}
                className="relative flex items-center justify-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#f2b949] rounded-full"
                aria-label={`Past record: ${p.record.title} (${p.record.startDate})`}
              >
                {/* Clean milestone node directly centered on the thick line */}
                <span className="w-5 h-5 rounded-full bg-[#120e0b] border-[2.5px] border-[#f8d47b] shadow-[0_0_16px_rgba(242,185,73,0.65)] group-hover:scale-125 group-hover:bg-[#2eb872] group-hover:border-[#9df5c8] transition-all" />

                {/* Clean, non-overlapping label directly above or below the thick line */}
                <span
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-[168px] text-center ${
                    p.side === 'top' ? 'bottom-[calc(100%+20px)]' : 'top-[calc(100%+20px)]'
                  }`}
                >
                  <span className="block font-mono text-[13.5px] font-medium text-[#f2b949] tabular-nums">
                    {p.record.startDate.slice(0, 7)}
                  </span>
                  <span className="mt-0.5 block text-[14.5px] leading-snug font-medium text-[#f4ece0] line-clamp-2 group-hover:text-white">
                    {p.record.title}
                  </span>
                </span>
              </button>
            </div>
          ))}

          {/* Initial Point Anchor ("Where I Stand Now") */}
          <button
            type="button"
            onClick={onOpenArchive}
            style={{ left: layout.startingPointX, top: layout.centerY }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8d47b] rounded-full"
            aria-label="Starting Point: Where I Stand Now"
          >
            <div className="w-8 h-8 rounded-full bg-[#fff5e2] border-[3px] border-[#2eb872] shadow-[0_0_32px_rgba(46,184,114,0.65),0_0_18px_rgba(242,185,73,0.6)] group-hover:scale-110 transition-transform" />
            <div className="mt-3 w-[190px] text-center pointer-events-none">
              <div className="font-mono text-[13px] text-[#3ed486] tabular-nums">
                {layout.startingPointDate}
              </div>
              <div className="text-[14px] font-semibold text-[#f4ece0]">
                {startingPoint.label || 'Where I Stand Now'}
              </div>
            </div>
          </button>

          {/* Cute Animated Miniature Loki walking strictly ON the golden timeline, then ascending to his throne */}
          <motion.div
            className="absolute z-30 -translate-x-1/2 -translate-y-full pointer-events-none"
            animate={{ left: lokiDisplayPos.x, top: lokiDisplayPos.y }}
            transition={
              coronationPhase === 'marching'
                ? { left: { duration: lokiMoveDuration, ease: 'linear' }, top: { duration: 0.25, ease: 'easeOut' } }
                : lokiWalking
                ? { left: { duration: lokiMoveDuration, ease: 'linear' }, top: { duration: 0.2, ease: 'easeOut' } }
                : coronationPhase === 'conjuring'
                ? { top: { duration: 0.75, ease: [0.22, 1, 0.36, 1] }, left: { duration: 0.15 } }
                : { type: 'spring', stiffness: 120, damping: 18 }
            }
            data-testid="timeline-avatar"
          >
            <MiniLokiFigure
              celebrationSeq={celebrationSeq}
              characterId={avatar.characterId || 'loki'}
              size={coronationPhase === 'enthroned' || coronationPhase === 'conjuring' ? 66 : 58}
              seated={coronationPhase === 'enthroned'}
              walking={lokiWalking}
              facingDir={lokiFacingDir}
              conjuring={coronationPhase === 'conjuring'}
            />
          </motion.div>

          {/* Dramatic Season 2 Finale banner stamp when Loki claims his throne at the Purpose */}
          <AnimatePresence>
            {showPurposeStamp && (
              <motion.div
                initial={{ opacity: 0, scale: 0.85, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: -8 }}
                transition={{ duration: 0.35 }}
                style={{ left: layout.purposeX, top: layout.centerY - 196 }}
                className="pointer-events-none absolute -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-[#121f18]/92 border border-[#3ed486]/70 shadow-[0_0_28px_rgba(62,212,134,0.45)] whitespace-nowrap"
              >
                <span className="font-mono text-[11px] tracking-[0.2em] uppercase text-[#7cf0b4]">
                  Glorious Purpose Reached
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Future empty state right after the Initial Point if Purpose was pruned */}
          {!hasPurpose && (
            <div
              style={{ left: layout.startingPointX + 260, top: layout.centerY }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 text-center space-y-2.5"
            >
              <button
                type="button"
                onClick={onCreatePurpose}
                className="px-5 py-2.5 rounded-xl bg-[#d96226] text-[#fff8ef] font-semibold text-sm hover:bg-[#ef7835] shadow-[0_0_32px_rgba(217,98,38,0.45)] transition-colors cursor-pointer whitespace-nowrap"
              >
                Define New Purpose
              </button>
              <p className="font-mono text-[11px] text-[#a69987] max-w-[230px]">
                Past timeline intact · chart a new future
              </p>
            </div>
          )}

          {/* Visible Goal Nodes (completed Rank 2 fuse onto main spine; completed Rank n>=3 fuse onto Rank n-1 curve) */}
          <AnimatePresence>
            {layout.goalNodes.map((pos) => {
              const photoCount = pos.goal.memoryPhotos?.length ?? 0;
              if (pos.isConsolidatedOnSpine) {
                const doneCount = pos.goal.milestones.filter((m) => m.completed).length;
                const totalCount = pos.goal.milestones.length;
                const side = pos.spineSide || 'top';
                const displayDate = (pos.effectiveDate || pos.goal.completedDate || pos.goal.targetDate || '').slice(0, 7) || 'Done';
                return (
                  <motion.div
                    key={pos.goal.id}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ left: pos.x, top: layout.centerY, scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                    style={{ left: pos.x, top: layout.centerY }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectGoal(pos.goal.id)}
                      className="relative flex items-center justify-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#3ed486] rounded-full"
                      aria-label={`Completed goal on main timeline: ${pos.goal.title}`}
                    >
                      {/* Clean glowing completed dot directly centered on the main golden spine */}
                      <span
                        className={`w-5 h-5 rounded-full bg-[#120e0b] border-[2.5px] transition-all group-hover:scale-125 ${
                          selectedGoalId === pos.goal.id
                            ? 'border-[#f8d47b] bg-[#2eb872] shadow-[0_0_20px_rgba(62,212,134,0.85)]'
                            : 'border-[#3ed486] shadow-[0_0_16px_rgba(62,212,134,0.65)] group-hover:bg-[#2eb872] group-hover:border-[#9df5c8]'
                        }`}
                      />

                      {/* Clean alternating above/below label matching past milestone styling */}
                      <span
                        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-[178px] text-center ${
                          side === 'top' ? 'bottom-[calc(100%+20px)]' : 'top-[calc(100%+20px)]'
                        }`}
                      >
                        <span className="inline-flex items-center justify-center gap-1.5 font-mono text-[13px] font-medium text-[#7cf0b4] tabular-nums">
                          <span>{displayDate}{totalCount > 0 ? ` · ${doneCount}/${totalCount}` : ''}</span>
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] text-[#f8d47b]">
                              <Camera className="w-3 h-3" />
                              {photoCount}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[14.5px] leading-snug font-medium text-[#f4ece0] line-clamp-2 group-hover:text-white">
                          {pos.goal.title}
                        </span>
                      </span>
                    </button>
                  </motion.div>
                );
              }
              if (pos.isConsolidatedOnParent) {
                const side = pos.spineSide || 'top';
                const displayDate = (pos.effectiveDate || pos.goal.completedDate || pos.goal.targetDate || '').slice(0, 7) || 'Done';
                return (
                  <motion.div
                    key={pos.goal.id}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ left: pos.x, top: pos.y, scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                    style={{ left: pos.x, top: pos.y }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-15"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectGoal(pos.goal.id);
                      }}
                      className="relative flex items-center justify-center cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#3ed486] rounded-full"
                      aria-label={`Completed Rank ${pos.goal.rank} goal merged onto parent branch: ${pos.goal.title}`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-[#120e0b] border-2 transition-all group-hover:scale-125 ${
                          selectedGoalId === pos.goal.id
                            ? 'border-[#f8d47b] bg-[#2eb872] shadow-[0_0_16px_rgba(62,212,134,0.85)]'
                            : 'border-[#3ed486] shadow-[0_0_12px_rgba(62,212,134,0.6)] group-hover:bg-[#2eb872] group-hover:border-[#9df5c8]'
                        }`}
                      />
                      <span
                        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-[150px] text-center ${
                          side === 'top' ? 'bottom-[calc(100%+12px)]' : 'top-[calc(100%+12px)]'
                        }`}
                      >
                        <span className="inline-flex items-center justify-center gap-1 font-mono text-[10.5px] font-medium text-[#7cf0b4] tabular-nums">
                          <span>{displayDate} · R{pos.goal.rank}</span>
                          {photoCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[#f8d47b]">
                              <Camera className="w-2.5 h-2.5" />
                              {photoCount}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[12px] leading-tight font-medium text-[#f4ece0] line-clamp-2 group-hover:text-white">
                          {pos.goal.title}
                        </span>
                      </span>
                    </button>
                  </motion.div>
                );
              }
              return (
                <GoalNodeButton
                  key={pos.goal.id}
                  pos={pos}
                  isSelected={selectedGoalId === pos.goal.id}
                  isFocusedBranch={expandedBranchIds.has(pos.goal.id)}
                  onSelect={onSelectGoal}
                  onExpandBranch={focusBranch}
                  onPruneBranch={onPruneBranch}
                  resolveMedia={resolveMedia}
                />
              );
            })}
          </AnimatePresence>
        </div>

        {/* Past Milestone Hover Preview Card (positioned safely above footer bar) */}
        <AnimatePresence>
          {hoveredPast && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute left-6 bottom-4 z-30 max-w-sm bg-[#16120f]/95 backdrop-blur-md border border-[#f2b949]/30 rounded-xl p-4 shadow-xl pointer-events-none"
            >
              <div className="text-[11px] font-mono text-[#a69987] tabular-nums">
                {hoveredPast.startDate}
                {hoveredPast.endDate ? ` – ${hoveredPast.endDate}` : ''} · {hoveredPast.category}
              </div>
              <div className="mt-1 font-display text-base font-semibold text-[#f4ece0]">
                {hoveredPast.title}
              </div>
              <div className="text-xs text-[#ef7835]">{hoveredPast.organization}</div>
              {hoveredPast.description && (
                <p className="mt-1.5 text-xs text-[#d6c9b8] leading-relaxed line-clamp-3">
                  {hoveredPast.description}
                </p>
              )}
              {hoveredPast.impact && (
                <div className="mt-2 pt-2 border-t border-white/[0.08] text-[11px] text-[#3ed486]">
                  {hoveredPast.impact}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Dedicated solid-frosted bottom footer strip (zero overlap with zoomed timeline labels!) */}
      <div className="relative z-30 shrink-0 min-h-14 px-4 sm:px-6 md:px-10 py-2 bg-[#0d0a08]/95 backdrop-blur-md border-t border-[#d96226]/20 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Orphaned branch notice or subtle status */}
        <div className="flex items-center min-w-0">
          {orphans.length > 0 ? (
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#1f130e] border border-[#ef7835]/50 text-xs">
              <GitMerge className="w-3.5 h-3.5 text-[#ef7835] shrink-0" />
              <span className="text-[#f4dfd1] truncate max-w-[200px] sm:max-w-[260px]">
                {orphans.length} unmerged: <strong>{orphans[0].title}</strong>
              </span>
              <button
                type="button"
                onClick={() => onRequestOrphanMerge(orphans[0].id)}
                className="px-2 py-0.5 rounded bg-[#d96226] text-[#fff8ef] font-semibold hover:bg-[#ef7835] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Merge
              </button>
            </div>
          ) : (
            <span className="hidden md:inline font-mono text-[10.5px] text-[#8a7d6d] whitespace-nowrap">
              Click node to open · Double-click or press +nested to expand
            </span>
          )}
        </div>

        {/* Center: Clean Scroll to Time Theater trigger */}
        <button
          type="button"
          onClick={onScrollToTheater}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-[#cabba7] hover:text-[#f8d47b] hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Scroll to Time Theater</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>

        {/* Right: Semantic Zoom Controls */}
        <div className="flex items-center gap-1 bg-[#16120f] border border-[#d96226]/30 rounded-xl p-1 shrink-0">
          <span className="hidden lg:inline font-mono text-[10px] text-[#f2b949] px-2 whitespace-nowrap">
            {zoomTierLabel}
          </span>
          <div className="hidden lg:block w-px h-4 bg-white/[0.1]" />
          <button
            type="button"
            onClick={() => zoomAroundPoint(zoom - 0.12)}
            aria-label="Zoom out timeline"
            className="p-1.5 rounded-lg text-[#c7baa8] hover:text-[#f4ece0] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] tabular-nums text-[#a69987] w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => zoomAroundPoint(zoom + 0.12)}
            aria-label="Zoom in timeline"
            className="p-1.5 rounded-lg text-[#c7baa8] hover:text-[#f4ece0] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/[0.1] mx-0.5" />
          <button
            type="button"
            onClick={centerOnNow}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[#c7baa8] hover:text-[#f4ece0] hover:bg-white/[0.06] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            Now
          </button>
          <button
            type="button"
            onClick={fitTimeline}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-[#c7baa8] hover:text-[#f4ece0] hover:bg-white/[0.06] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit
          </button>
        </div>
      </div>
    </section>
  );
};
