import { FilmRoll, GoalNode, LifeRecord, StartingPointConfig } from './types';

export const MAX_FRAMES_PER_ROLL = 50;

export interface RankedGoal extends GoalNode {
  rank: number; // 1 = Purpose, 2 = Primary Subgoal, 3..N nested
  completionRatio: number; // 0..1 based on tiny milestones
  isUnmerged: boolean;
}

export interface PositionedPastNode {
  record: LifeRecord;
  x: number;
  y: number;
  side: 'top' | 'bottom'; // Label side only; node marker always sits on centerY
}

export interface PositionedGoalNode {
  goal: RankedGoal;
  x: number;
  y: number;
  radius: number;
  branchLevel: number; // 0 for Purpose, 1 for Rank 2, etc.
  hiddenChildCount: number; // Count of nested children currently hidden by semantic zoom
}

export interface BranchCurve {
  id: string;
  fromGoalId?: string;
  toGoalId: string;
  pathD: string;
  rank: number;
  completionRatio: number;
  isUnmerged: boolean;
  kind: 'outgoing' | 'merge' | 'spine';
  accentColor: string;
}

export interface TimelineLayout {
  width: number;
  height: number;
  centerY: number;
  pastStartX: number;
  startingPointX: number;
  purposeX: number;
  consolidationRatio: number; // 0 (widely branched) .. 1 (tightly fused golden filament)
  avatarProgress: number; // 0..1 along spine from Starting Point to Purpose
  avatarX: number;
  avatarY: number;
  pastNodes: PositionedPastNode[];
  goalNodes: PositionedGoalNode[];
  branches: BranchCurve[];
  startingPointDate: string;
}

/**
 * Computes decreasing hierarchy ranks:
 * Rank 1 = THE PURPOSE
 * Rank 2 = Direct children of Purpose (or primary top-level branches)
 * Rank 3+ = Recursively nested children of parent goals
 */
export function computeGoalRanks(goals: GoalNode[]): RankedGoal[] {
  const byId = new Map<string, GoalNode>();
  for (const g of goals) byId.set(g.id, g);

  const purpose = goals.find((g) => g.isPurpose) ?? null;

  const memoRank = new Map<string, number>();

  const resolveRank = (goal: GoalNode, visited = new Set<string>()): number => {
    if (memoRank.has(goal.id)) return memoRank.get(goal.id)!;
    if (goal.isPurpose) {
      memoRank.set(goal.id, 1);
      return 1;
    }
    if (visited.has(goal.id)) return 2;
    visited.add(goal.id);

    if (!goal.parentId || !byId.has(goal.parentId)) {
      const rank = goal.isOrphan ? 2 : 2;
      memoRank.set(goal.id, rank);
      return rank;
    }
    const parent = byId.get(goal.parentId)!;
    if (parent.isPurpose) {
      memoRank.set(goal.id, 2);
      return 2;
    }
    const rank = resolveRank(parent, visited) + 1;
    memoRank.set(goal.id, rank);
    return rank;
  };

  return goals.map((goal) => {
    const rank = resolveRank(goal);
    const total = goal.milestones.length;
    const completed = goal.milestones.filter((m) => m.completed).length;
    const completionRatio = total > 0 ? completed / total : 0;

    // A goal is considered unmerged/orphaned if it is not the Purpose and has neither a valid mergeTargetId nor is explicitly merged toward Purpose/parent
    const isUnmerged =
      !goal.isPurpose &&
      (Boolean(goal.isOrphan) ||
        (!goal.mergeTargetId && !purpose) ||
        (goal.mergeTargetId !== null && !byId.has(goal.mergeTargetId)));

    return {
      ...goal,
      rank,
      completionRatio,
      isUnmerged,
    };
  });
}

/**
 * Determines the Starting Point ("Where I Stand Now") ISO date string
 */
export function resolveStartingPointDate(
  records: LifeRecord[],
  config: StartingPointConfig
): string {
  if (config.mode === 'manual' && config.manualDate) {
    return config.manualDate;
  }
  if (records.length === 0) {
    return new Date().toISOString().slice(0, 10);
  }
  const latest = records
    .map((r) => r.endDate || r.startDate)
    .filter(Boolean)
    .sort()
    .pop();
  return latest || new Date().toISOString().slice(0, 10);
}

/**
 * Computes overall milestone unlock progress (0..1) across non-purpose + purpose goals.
 * Drives both avatar travel distance and branch consolidation tightening.
 */
export function computeConsolidationMetrics(goals: GoalNode[]): {
  completedMilestones: number;
  totalMilestones: number;
  consolidationRatio: number;
  avatarProgress: number;
} {
  let totalMilestones = 0;
  let completedMilestones = 0;

  for (const g of goals) {
    totalMilestones += g.milestones.length;
    completedMilestones += g.milestones.filter((m) => m.completed).length;
  }

  const ratio = totalMilestones > 0 ? completedMilestones / totalMilestones : 0;
  // Slightly eased curve so every early milestone visibly pulls branches inward
  const consolidationRatio = Math.min(1, Math.pow(ratio, 0.85));
  // Avatar advances smoothly along 8%..92% of the path between Starting Point and Purpose
  const avatarProgress = Math.min(0.96, ratio * 0.92 + (completedMilestones > 0 ? 0.04 : 0));

  return {
    completedMilestones,
    totalMilestones,
    consolidationRatio,
    avatarProgress,
  };
}

/**
 * Detects orphaned/unmerged goal nodes that do not curve back into the Sacred Timeline
 */
export function detectOrphanBranches(goals: GoalNode[]): RankedGoal[] {
  return computeGoalRanks(goals).filter((g) => g.isUnmerged);
}

/**
 * Enforces the 50-item maximum per film roll
 */
export function canAddFramesToRoll(roll: FilmRoll, countToAdd: number): {
  allowed: number;
  rejected: number;
  isFull: boolean;
} {
  const remaining = Math.max(0, MAX_FRAMES_PER_ROLL - roll.frames.length);
  const allowed = Math.min(remaining, Math.max(0, countToAdd));
  const rejected = Math.max(0, countToAdd - allowed);
  return {
    allowed,
    rejected,
    isFull: remaining === 0,
  };
}

/**
 * Formats frame indicator e.g. 05 / 50
 */
export function formatFrameCounter(index: number, total: number, max = MAX_FRAMES_PER_ROLL): string {
  const current = total === 0 ? 0 : Math.min(Math.max(1, index + 1), total);
  const denom = Math.max(total, max);
  return `${String(current).padStart(2, '0')} / ${String(denom).padStart(2, '0')}`;
}

export interface SemanticZoomOptions {
  /** Current canvas zoom level. When omitted, all ranks are rendered (full layout). */
  zoom?: number;
  /** Optional focused Rank 2+ branch whose direct/nested children stay revealed even when zoomed out. */
  focusedBranchId?: string | null;
}

/**
 * Returns the maximum visible hierarchy rank for a given semantic zoom level.
 * Default / zoomed out (< 0.90): Rank 1 (Purpose) + Rank 2 (Primary Subgoals) only.
 * Zoomed in (>= 0.90): reveals Rank 3 subgoals.
 * Deep zoom (>= 1.15): reveals Rank 4+ nested subgoals.
 */
export function getMaxVisibleRankForZoom(zoom: number): number {
  if (zoom >= 1.15) return Number.POSITIVE_INFINITY;
  if (zoom >= 0.9) return 3;
  return 2;
}

/**
 * Collects all descendant goal IDs recursively under a root goal ID.
 */
export function getDescendantGoalIds(goals: GoalNode[], rootId: string): Set<string> {
  const descendants = new Set<string>();
  const childrenByParent = new Map<string, string[]>();
  for (const g of goals) {
    if (!g.parentId) continue;
    const list = childrenByParent.get(g.parentId) ?? [];
    list.push(g.id);
    childrenByParent.set(g.parentId, list);
  }
  const stack = [...(childrenByParent.get(rootId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (descendants.has(id)) continue;
    descendants.add(id);
    const next = childrenByParent.get(id);
    if (next) stack.push(...next);
  }
  return descendants;
}

/**
 * TVA Prune Branch: removes a subgoal and all of its nested child sub-branches.
 * Refuses to prune the Rank 1 Purpose directly (use resetFutureTimeline instead).
 */
export function pruneSubgoalBranch(goals: GoalNode[], targetGoalId: string): {
  remaining: GoalNode[];
  prunedIds: string[];
} {
  const target = goals.find((g) => g.id === targetGoalId);
  if (!target || target.isPurpose) {
    return { remaining: goals, prunedIds: [] };
  }
  const toRemove = getDescendantGoalIds(goals, targetGoalId);
  toRemove.add(targetGoalId);

  const remaining = goals
    .filter((g) => !toRemove.has(g.id))
    .map((g) => ({
      ...g,
      mergeTargetId: g.mergeTargetId && toRemove.has(g.mergeTargetId) ? null : g.mergeTargetId,
    }));

  return {
    remaining,
    prunedIds: Array.from(toRemove),
  };
}

/**
 * TVA Prune Purpose / Reset Future Timeline:
 * Clears all future goals (Purpose + all branches) while leaving past Life Archive untouched.
 */
export function resetFutureTimeline(): GoalNode[] {
  return [];
}

/**
 * Pure layout solver producing the full Sacred Timeline coordinate geometry & Bézier curves.
 * Past records sit strictly along the single thick luminous line (y = centerY) in chronological order.
 */
export function computeTimelineLayout(
  lifeRecords: LifeRecord[],
  goals: GoalNode[],
  startingPointConfig: StartingPointConfig,
  semanticOptions?: SemanticZoomOptions
): TimelineLayout {
  const centerY = 390;
  const height = 780;
  const pastStartX = 140;

  const sortedPast = [...lifeRecords].sort((a, b) => a.startDate.localeCompare(b.startDate));
  // Generous horizontal spacing so timestamps + titles stay cleanly legible directly along the single thick line
  const pastSpacing = sortedPast.length > 0 ? Math.max(152, Math.min(185, 860 / sortedPast.length)) : 160;
  const startingPointX = Math.max(540, pastStartX + Math.max(0, sortedPast.length - 1) * pastSpacing + 165);

  const ranked = computeGoalRanks(goals);
  const purpose = ranked.find((g) => g.isPurpose) ?? null;
  const { consolidationRatio, avatarProgress } = computeConsolidationMetrics(goals);

  // Determine vertical spread multiplier — shrinks smoothly as branches consolidate toward the golden spine
  const spreadFactor = 1 - consolidationRatio * 0.42;

  const maxVisibleRank =
    semanticOptions?.zoom !== undefined
      ? getMaxVisibleRankForZoom(semanticOptions.zoom)
      : Number.POSITIVE_INFINITY;
  const focusedId = semanticOptions?.focusedBranchId ?? null;
  const focusedDescendants = focusedId ? getDescendantGoalIds(goals, focusedId) : new Set<string>();

  const isGoalVisible = (g: RankedGoal): boolean => {
    if (g.isPurpose || g.isUnmerged) return true;
    if (g.rank <= maxVisibleRank) return true;
    if (focusedId && (g.id === focusedId || focusedDescendants.has(g.id))) return true;
    return false;
  };

  const visibleRanked = ranked.filter(isGoalVisible);
  const visibleIds = new Set(visibleRanked.map((g) => g.id));

  const hiddenChildCounts = new Map<string, number>();
  for (const g of ranked) {
    if (g.isPurpose) continue;
    const desc = getDescendantGoalIds(goals, g.id);
    let hidden = 0;
    for (const id of desc) {
      if (!visibleIds.has(id)) hidden += 1;
    }
    hiddenChildCounts.set(g.id, hidden);
  }

  const maxRank = ranked.reduce((acc, g) => Math.max(acc, g.rank), 2);
  const futureSpan = goals.length === 0 ? 520 : Math.max(1080, Math.min(1480, maxRank * 300 + 240));
  const purposeX = startingPointX + futureSpan;
  const width = purposeX + 220;

  // Position ALL past milestones strictly along the single thick luminous line (y = centerY)
  const pastNodes: PositionedPastNode[] = sortedPast.map((record, i) => {
    const t = sortedPast.length > 1 ? i / (sortedPast.length - 1) : 0.5;
    const x =
      sortedPast.length > 1
        ? pastStartX + t * (startingPointX - pastStartX - 145)
        : (pastStartX + startingPointX - 115) / 2;
    const side: 'top' | 'bottom' = i % 2 === 0 ? 'top' : 'bottom';
    return { record, x, y: centerY, side };
  });

  // Position visible future goal nodes grouped by hierarchy rank
  const goalMap = new Map<string, PositionedGoalNode>();
  const rank2Goals = visibleRanked.filter((g) => !g.isPurpose && g.rank === 2 && !g.isUnmerged);
  const orphanGoals = visibleRanked.filter((g) => !g.isPurpose && g.isUnmerged);
  const deeperGoals = visibleRanked.filter((g) => !g.isPurpose && g.rank >= 3 && !g.isUnmerged);

  // Place Purpose (Rank 1) at far right on the central spine
  if (purpose) {
    goalMap.set(purpose.id, {
      goal: purpose,
      x: purposeX,
      y: centerY,
      radius: 56,
      branchLevel: 0,
      hiddenChildCount: hiddenChildCounts.get(purpose.id) ?? 0,
    });
  }

  // Place Rank 2 primary subgoals symmetrically fanning outward along clean top/bottom arcs
  const r2BaseSpread = 162 * spreadFactor;
  rank2Goals.forEach((goal, idx) => {
    const sign = idx % 2 === 0 ? -1 : 1;
    const pairIdx = Math.floor(idx / 2);
    const laneOffset = r2BaseSpread + pairIdx * 118 * spreadFactor;
    const progressAlong =
      maxVisibleRank <= 2 && !focusedId
        ? 0.37 + (rank2Goals.length > 1 ? (idx / Math.max(1, rank2Goals.length - 1)) * 0.08 - 0.04 : 0)
        : 0.25 + (rank2Goals.length > 1 ? (idx / rank2Goals.length) * 0.18 : 0.12);
    const x = startingPointX + futureSpan * progressAlong;
    const y = centerY + sign * laneOffset;
    goalMap.set(goal.id, {
      goal,
      x,
      y,
      radius: 40,
      branchLevel: 1,
      hiddenChildCount: hiddenChildCounts.get(goal.id) ?? 0,
    });
  });

  // Place Rank 3..N nested subgoals radiating beyond their parent nodes, guaranteed non-overlapping
  const byParent = new Map<string, RankedGoal[]>();
  for (const g of deeperGoals) {
    const key = g.parentId || '__root__';
    const list = byParent.get(key) ?? [];
    list.push(g);
    byParent.set(key, list);
  }

  const orderedDeeper = [...deeperGoals].sort((a, b) => a.rank - b.rank);
  for (const goal of orderedDeeper) {
    const parentPos = goal.parentId ? goalMap.get(goal.parentId) : undefined;
    const siblings = byParent.get(goal.parentId || '__root__') ?? [goal];
    const sibIndex = siblings.findIndex((s) => s.id === goal.id);
    const sibCount = siblings.length;

    const baseX = parentPos ? parentPos.x : startingPointX + futureSpan * 0.3;
    const baseY = parentPos ? parentPos.y : centerY;
    const dir = baseY <= centerY ? -1 : 1;

    const spreadStep = sibCount === 1 ? 0 : (sibIndex - (sibCount - 1) / 2);
    const x = Math.min(purposeX - 210, baseX + 275 + (sibIndex % 2) * 145);
    const y = Math.max(
      115,
      Math.min(
        height - 115,
        sibCount >= 2
          ? baseY + spreadStep * 155 * spreadFactor
          : baseY + dir * 70 * spreadFactor
      )
    );
    const radius = Math.max(20, Math.round(36 - (goal.rank - 2) * 7));

    goalMap.set(goal.id, {
      goal,
      x,
      y,
      radius,
      branchLevel: goal.rank - 1,
      hiddenChildCount: hiddenChildCounts.get(goal.id) ?? 0,
    });
  }

  // Place unmerged/orphan branches clearly rightward away from Rank 2 captions so zero overlap occurs
  orphanGoals.forEach((goal, idx) => {
    const x = startingPointX + futureSpan * (0.72 + idx * 0.12);
    const y = idx % 2 === 0 ? height - 122 : 122;
    goalMap.set(goal.id, {
      goal,
      x: Math.min(purposeX - 215, x),
      y,
      radius: 30,
      branchLevel: goal.rank - 1,
      hiddenChildCount: hiddenChildCounts.get(goal.id) ?? 0,
    });
  });

  // Build organic Bézier curves
  const branches: BranchCurve[] = [];

  // Central Sacred Timeline spine (Thick Past line -> Starting Point -> Purpose or open stub)
  const spineEndX = purpose ? purposeX : startingPointX + 420;
  branches.push({
    id: 'spine-main',
    toGoalId: purpose?.id || 'purpose',
    pathD: `M ${pastStartX - 80} ${centerY} L ${spineEndX} ${centerY}`,
    rank: 1,
    completionRatio: consolidationRatio,
    isUnmerged: false,
    kind: 'spine',
    accentColor: '#f2b949',
  });

  for (const pos of goalMap.values()) {
    const g = pos.goal;
    if (g.isPurpose) continue;

    const accent = g.appearance.accentColor || (g.isUnmerged ? '#d97757' : '#e5a93c');

    if (g.isUnmerged) {
      // Drifts outward away from the central timeline without curving back in
      const originX = startingPointX + futureSpan * 0.52;
      const ctrl1X = originX + 100;
      const ctrl2X = pos.x - 85;
      branches.push({
        id: `orphan-out-${g.id}`,
        toGoalId: g.id,
        pathD: `M ${originX} ${centerY} C ${ctrl1X} ${centerY}, ${ctrl2X} ${pos.y}, ${pos.x} ${pos.y}`,
        rank: g.rank,
        completionRatio: g.completionRatio,
        isUnmerged: true,
        kind: 'outgoing',
        accentColor: accent,
      });
      continue;
    }

    // Outgoing curve from parent (or Starting Point for Rank 2)
    const parentPos = g.parentId ? goalMap.get(g.parentId) : undefined;
    const isDirectFromSpine = !parentPos || parentPos.goal.isPurpose;
    const startX = isDirectFromSpine ? startingPointX : parentPos.x;
    const startY = isDirectFromSpine ? centerY : parentPos.y;
    const dx = pos.x - startX;

    branches.push({
      id: `out-${g.id}`,
      fromGoalId: parentPos?.goal.id,
      toGoalId: g.id,
      pathD: `M ${startX} ${startY} C ${startX + dx * 0.52} ${startY}, ${pos.x - dx * 0.42} ${pos.y}, ${pos.x} ${pos.y}`,
      rank: g.rank,
      completionRatio: g.completionRatio,
      isUnmerged: false,
      kind: 'outgoing',
      accentColor: accent,
    });

    // Convergence / Merging curve back into mergeTarget (or parent / Purpose)
    const mergeNode =
      (g.mergeTargetId ? goalMap.get(g.mergeTargetId) : undefined) ||
      (purpose ? goalMap.get(purpose.id) : undefined);

    if (mergeNode && mergeNode.goal.id !== g.id) {
      const targetX = mergeNode.goal.isPurpose ? purposeX : Math.max(pos.x + 120, mergeNode.x);
      const targetY = mergeNode.y;
      const mdx = targetX - pos.x;
      branches.push({
        id: `merge-${g.id}`,
        fromGoalId: g.id,
        toGoalId: mergeNode.goal.id,
        pathD: `M ${pos.x} ${pos.y} C ${pos.x + mdx * 0.52} ${pos.y}, ${targetX - mdx * 0.36} ${targetY}, ${targetX} ${targetY}`,
        rank: g.rank,
        completionRatio: g.completionRatio,
        isUnmerged: false,
        kind: 'merge',
        accentColor: accent,
      });
    }
  }

  const avatarX =
    goals.length === 0
      ? startingPointX
      : startingPointX + (purposeX - startingPointX) * avatarProgress;

  return {
    width,
    height,
    centerY,
    pastStartX,
    startingPointX,
    purposeX,
    consolidationRatio,
    avatarProgress,
    avatarX,
    avatarY: centerY,
    pastNodes,
    goalNodes: Array.from(goalMap.values()),
    branches,
    startingPointDate: resolveStartingPointDate(lifeRecords, startingPointConfig),
  };
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
