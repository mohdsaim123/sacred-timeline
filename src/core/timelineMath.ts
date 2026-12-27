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
  isConsolidatedOnSpine?: boolean; // True when Rank 2 subtree is 100% completed and merged onto Rank 1 main spine
  isConsolidatedOnParent?: boolean; // True when Rank n>=3 subtree is 100% completed and merged onto Rank n-1 branch curve
  consolidatedParentId?: string;
  spineSide?: 'top' | 'bottom'; // Alternating label side when consolidated on a timeline/branch
  effectiveDate?: string; // Completion date displayed on consolidated nodes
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
  isLokiOnThrone: boolean; // True when all non-purpose goals are complete and Loki sits at the Purpose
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
    const completionRatio =
      goal.completed === true ? 1 : total > 0 ? completed / total : 0;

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
 * Determines whether a single goal node itself is marked complete.
 * Explicit `completed` flag takes precedence; otherwise falls back to all milestones completed (when >= 1 milestone exists).
 */
export function isGoalMarkedComplete(goal: GoalNode): boolean {
  if (goal.completed === true) return true;
  if (goal.completed === false) return false;
  return goal.milestones.length > 0 && goal.milestones.every((m) => m.completed);
}

/**
 * Resolves the effective completion date (YYYY-MM-DD) for ordering completed goals chronologically.
 */
export function getGoalCompletionDate(goal: GoalNode): string {
  if (goal.completedDate && goal.completedDate.trim()) {
    return goal.completedDate.trim().slice(0, 10);
  }
  const latestMilestoneDate = goal.milestones
    .filter((m) => m.completed && m.completedAt)
    .map((m) => m.completedAt!.slice(0, 10))
    .sort()
    .pop();
  if (latestMilestoneDate) return latestMilestoneDate;
  return goal.targetDate || new Date().toISOString().slice(0, 10);
}

/**
 * Determines the Starting Point ("Where I Stand Now") ISO date string
 */
export function resolveStartingPointDate(
  records: LifeRecord[],
  config: StartingPointConfig,
  goals?: GoalNode[]
): string {
  if (config.mode === 'manual' && config.manualDate) {
    return config.manualDate;
  }
  const candidates: string[] = records
    .map((r) => r.endDate || r.startDate)
    .filter(Boolean);

  if (goals && goals.length > 0) {
    const ranked = computeGoalRanks(goals);
    for (const g of ranked) {
      if (!g.isPurpose && g.rank === 2 && !g.isUnmerged && isSubtreeComplete(goals, g.id)) {
        candidates.push(getGoalCompletionDate(g));
      }
    }
  }

  if (candidates.length === 0) {
    return new Date().toISOString().slice(0, 10);
  }
  return candidates.sort().pop() || new Date().toISOString().slice(0, 10);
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
  /**
   * When provided, disables zoom-based rank auto-expansion completely and reveals ONLY
   * Rank 1/2/orphans plus children of nodes explicitly expanded via button or double-click.
   */
  expandedBranchIds?: string[];
}

/**
 * Returns the maximum visible hierarchy rank for a given semantic zoom level.
 * Default / zoomed out (< 0.90): Rank 1 (Purpose) + Rank 2 (Primary Subgoals) only.
 * Zoomed in (>= 0.90): reveals Rank 3 subgoals.
 * Deep zoom (>= 1.04): reveals Rank 4+ nested subgoals.
 */
export function getMaxVisibleRankForZoom(zoom: number): number {
  if (zoom >= 1.04) return Number.POSITIVE_INFINITY;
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
 * Returns true when a goal AND all of its descendant sub-branches are complete
 * (zero unfinished tasks behind it). Such branches automatically consolidate
 * onto their parent rank (n-1) timeline or branch.
 */
export function isSubtreeComplete(goals: GoalNode[], rootId: string): boolean {
  const byId = new Map<string, GoalNode>();
  for (const g of goals) byId.set(g.id, g);
  const root = byId.get(rootId);
  if (!root || root.isPurpose || root.isOrphan) return false;
  if (!isGoalMarkedComplete(root)) return false;

  const descIds = getDescendantGoalIds(goals, rootId);
  for (const id of descIds) {
    const g = byId.get(id);
    if (g && !isGoalMarkedComplete(g)) {
      return false;
    }
  }

  return true;
}

interface CubicBezierPts {
  p0: { x: number; y: number };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  p3: { x: number; y: number };
}

function evalCubicBezier(c: CubicBezierPts, t: number): { x: number; y: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * c.p0.x + 3 * uu * t * c.p1.x + 3 * u * tt * c.p2.x + ttt * c.p3.x,
    y: uuu * c.p0.y + 3 * uu * t * c.p1.y + 3 * u * tt * c.p2.y + ttt * c.p3.y,
  };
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

  const ranked = computeGoalRanks(goals);
  const purpose = ranked.find((g) => g.isPurpose) ?? null;
  const { consolidationRatio, avatarProgress } = computeConsolidationMetrics(goals);

  // Determine which non-purpose, non-orphan branches have fully completed subtrees.
  const subtreeCompleteMap = new Map<string, boolean>();
  for (const g of ranked) {
    if (!g.isPurpose && !g.isUnmerged) {
      subtreeCompleteMap.set(g.id, isSubtreeComplete(goals, g.id));
    }
  }

  // Rank 2 goals whose entire subtree is complete merge directly onto the Rank 1 main spine.
  const consolidatedRank2 = ranked
    .filter((g) => !g.isPurpose && g.rank === 2 && !g.isUnmerged && subtreeCompleteMap.get(g.id))
    .sort((a, b) => getGoalCompletionDate(a).localeCompare(getGoalCompletionDate(b)));
  const consolidatedRootIds = new Set(consolidatedRank2.map((g) => g.id));
  const consolidatedHiddenIds = new Set<string>();
  for (const rootId of consolidatedRootIds) {
    for (const descId of getDescendantGoalIds(goals, rootId)) {
      consolidatedHiddenIds.add(descId);
    }
  }

  // Unified chronological main spine: past Life Archive records + completed Rank 2 goals
  type SpineEntry =
    | { kind: 'past'; date: string; record: LifeRecord }
    | { kind: 'goal'; date: string; goal: RankedGoal };

  const unifiedSpine: SpineEntry[] = [
    ...sortedPast.map((record) => ({ kind: 'past' as const, date: record.startDate || '', record })),
    ...consolidatedRank2.map((goal) => ({
      kind: 'goal' as const,
      date: getGoalCompletionDate(goal),
      goal,
    })),
  ].sort((a, b) => {
    const cmp = a.date.localeCompare(b.date);
    if (cmp !== 0) return cmp;
    if (a.kind !== b.kind) return a.kind === 'past' ? -1 : 1;
    const titleA = a.kind === 'past' ? a.record.title : a.goal.title;
    const titleB = b.kind === 'past' ? b.record.title : b.goal.title;
    return titleA.localeCompare(titleB);
  });

  // Reserve room on the main spine for all chronological spine entries
  const totalSpineItems = unifiedSpine.length;
  const spineSpacing = totalSpineItems > 0 ? Math.max(152, Math.min(185, 980 / totalSpineItems)) : 160;
  const adjustedStartingPointX = Math.max(
    540,
    pastStartX + Math.max(0, totalSpineItems - 1) * spineSpacing + 165
  );

  // Determine vertical spread multiplier — shrinks smoothly as branches consolidate toward the golden spine
  const spreadFactor = 1 - consolidationRatio * 0.42;

  const maxVisibleRank =
    semanticOptions?.zoom !== undefined
      ? getMaxVisibleRankForZoom(semanticOptions.zoom)
      : Number.POSITIVE_INFINITY;
  const focusedId = semanticOptions?.focusedBranchId ?? null;
  const focusedDescendants = focusedId ? getDescendantGoalIds(goals, focusedId) : new Set<string>();
  const explicitExpandSet =
    semanticOptions?.expandedBranchIds !== undefined
      ? new Set(semanticOptions.expandedBranchIds)
      : null;

  const maxRank = ranked.reduce((acc, g) => Math.max(acc, g.rank), 2);
  const futureSpan =
    goals.length === 0
      ? 520
      : Math.max(1080, Math.min(2100, maxRank * 420 + 240));
  const purposeX = adjustedStartingPointX + futureSpan;
  const width = purposeX + 220;

  const pastNodes: PositionedPastNode[] = [];
  const goalMap = new Map<string, PositionedGoalNode>();
  const outgoingCurves = new Map<string, CubicBezierPts>();

  // Place unified chronological main spine (past records interleaved with completed Rank 2 goals)
  unifiedSpine.forEach((entry, idx) => {
    const t = totalSpineItems > 1 ? idx / (totalSpineItems - 1) : 0.5;
    const x =
      totalSpineItems > 1
        ? pastStartX + t * (adjustedStartingPointX - pastStartX - 145)
        : (pastStartX + adjustedStartingPointX - 115) / 2;
    const side: 'top' | 'bottom' = idx % 2 === 0 ? 'top' : 'bottom';
    if (entry.kind === 'past') {
      pastNodes.push({ record: entry.record, x, y: centerY, side });
    } else {
      goalMap.set(entry.goal.id, {
        goal: entry.goal,
        x,
        y: centerY,
        radius: 10,
        branchLevel: 0,
        hiddenChildCount: 0,
        isConsolidatedOnSpine: true,
        spineSide: side,
        effectiveDate: entry.date,
      });
    }
  });

  // Place Purpose (Rank 1) at far right on the central spine
  if (purpose) {
    goalMap.set(purpose.id, {
      goal: purpose,
      x: purposeX,
      y: centerY,
      radius: 56,
      branchLevel: 0,
      hiddenChildCount: 0,
    });
  }

  // Unfinished Rank 2 goals sorted chronologically by targetDate left-to-right
  const rank2Goals = ranked
    .filter((g) => !g.isPurpose && g.rank === 2 && !g.isUnmerged && !consolidatedRootIds.has(g.id))
    .sort((a, b) => (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31'));

  const orphanGoals = ranked.filter((g) => !g.isPurpose && g.isUnmerged);

  // Place Rank 2 primary subgoals chronologically along left-to-right target dates, alternating top/bottom arcs
  const r2BaseSpread = 162 * spreadFactor;
  rank2Goals.forEach((goal, idx) => {
    const sign = idx % 2 === 0 ? -1 : 1;
    const pairIdx = Math.floor(idx / 2);
    const laneOffset = r2BaseSpread + pairIdx * 118 * spreadFactor;
    const hasExpandedDeeper = explicitExpandSet
      ? explicitExpandSet.size > 0
      : maxVisibleRank > 2 || Boolean(focusedId);
    // When deeper prerequisite ranks (Rank 3+) are visible, place Rank 2 nodes further right
    // so prerequisite children sit cleanly BEFORE (to the left of) their parent node!
    const progressAlong =
      rank2Goals.length <= 1
        ? hasExpandedDeeper
          ? 0.68
          : 0.40
        : hasExpandedDeeper
        ? 0.56 + (idx / Math.max(1, rank2Goals.length - 1)) * 0.20
        : 0.24 + (idx / Math.max(1, rank2Goals.length - 1)) * 0.42;
    const x = adjustedStartingPointX + futureSpan * progressAlong;
    const y = centerY + sign * laneOffset;
    goalMap.set(goal.id, {
      goal,
      x,
      y,
      radius: 40,
      branchLevel: 1,
      hiddenChildCount: 0,
    });

    const dx = x - adjustedStartingPointX;
    outgoingCurves.set(goal.id, {
      p0: { x: adjustedStartingPointX, y: centerY },
      p1: { x: adjustedStartingPointX + dx * 0.52, y: centerY },
      p2: { x: x - dx * 0.42, y },
      p3: { x, y },
    });
  });

  // Process Rank 3..N goals strictly in ascending rank order so rank n merges onto rank (n-1)
  const isUnfinishedVisible = (g: RankedGoal): boolean => {
    if (explicitExpandSet !== null) {
      // Explicit button / double-click mode: zoom NEVER auto-expands or hides branches!
      return Boolean(g.parentId && explicitExpandSet.has(g.parentId));
    }
    if (g.rank <= maxVisibleRank) return true;
    if (focusedId && (g.id === focusedId || focusedDescendants.has(g.id))) return true;
    return false;
  };

  const orderedDeeper = ranked
    .filter((g) => !g.isPurpose && g.rank >= 3 && !g.isUnmerged)
    .sort((a, b) => a.rank - b.rank || (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31'));

  const consolidatedChildrenByParent = new Map<string, RankedGoal[]>();
  const unfinishedChildrenByParent = new Map<string, RankedGoal[]>();
  // Track every placed OR scheduled unfinished parent so Rank 4+ children see their Rank 3 parent!
  const scheduledParentIds = new Set<string>();
  for (const [id, pos] of goalMap.entries()) {
    if (!pos.isConsolidatedOnSpine && !pos.isConsolidatedOnParent) {
      scheduledParentIds.add(id);
    }
  }

  for (const goal of orderedDeeper) {
    if (consolidatedHiddenIds.has(goal.id)) continue;
    if (!goal.parentId || !scheduledParentIds.has(goal.parentId)) {
      continue;
    }

    const pId = goal.parentId;
    if (subtreeCompleteMap.get(goal.id)) {
      // Completed subtree at rank n merges directly onto its parent's (rank n-1) branch curve!
      const list = consolidatedChildrenByParent.get(pId) ?? [];
      list.push(goal);
      consolidatedChildrenByParent.set(pId, list);
      for (const descId of getDescendantGoalIds(goals, goal.id)) {
        consolidatedHiddenIds.add(descId);
      }
    } else if (isUnfinishedVisible(goal)) {
      const list = unfinishedChildrenByParent.get(pId) ?? [];
      list.push(goal);
      unfinishedChildrenByParent.set(pId, list);
      scheduledParentIds.add(goal.id);
    }
  }

  // Place completed direct children chronologically along their parent's outgoing curve
  for (const [parentId, completedKids] of consolidatedChildrenByParent.entries()) {
    const parentPos = goalMap.get(parentId);
    const curve = outgoingCurves.get(parentId);
    if (!parentPos || !curve) continue;
    completedKids.sort((a, b) => getGoalCompletionDate(a).localeCompare(getGoalCompletionDate(b)));
    completedKids.forEach((child, idx) => {
      const t = 0.24 + ((idx + 1) / (completedKids.length + 1)) * 0.52;
      const pt = evalCubicBezier(curve, t);
      goalMap.set(child.id, {
        goal: child,
        x: pt.x,
        y: pt.y,
        radius: 8,
        branchLevel: child.rank - 1,
        hiddenChildCount: 0,
        isConsolidatedOnParent: true,
        consolidatedParentId: parentId,
        spineSide: idx % 2 === 0 ? 'top' : 'bottom',
        effectiveDate: getGoalCompletionDate(child),
      });
    });
  }

  // Place unfinished Rank 3..N prerequisite siblings strictly BEFORE (left of) their parent node,
  // ordered left-to-right chronologically by targetDate so prerequisites feed INTO the parent.
  const orderedRanks = Array.from(new Set(orderedDeeper.map((g) => g.rank))).sort((a, b) => a - b);
  for (const r of orderedRanks) {
    for (const [parentId, siblings] of unfinishedChildrenByParent.entries()) {
      const rankSibs = siblings.filter((s) => s.rank === r);
      if (rankSibs.length === 0) continue;
      rankSibs.sort((a, b) => (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31'));
      const parentPos = goalMap.get(parentId);
      const parentX = parentPos ? parentPos.x : adjustedStartingPointX + futureSpan * 0.6;
      const baseY = parentPos ? parentPos.y : centerY;
      const dir = baseY <= centerY ? -1 : 1;
      const sibCount = rankSibs.length;

      // Span strictly between origin (startingPointX) and parentX so child.x < parent.x always,
      // while reserving enough room for nested Rank 4+ prerequisites to fan cleanly to the left.
      const spanStartX = Math.max(
        adjustedStartingPointX + (r >= 4 ? 75 : 220),
        parentX - Math.min(620, Math.max(260, sibCount * 175))
      );
      const spanEndX = Math.max(spanStartX + 40, parentX - 155);

      rankSibs.forEach((goal, sibIndex) => {
        const t = sibCount === 1 ? 0.55 : sibIndex / (sibCount - 1);
        const x = Math.min(parentX - 105, spanStartX + t * (spanEndX - spanStartX));
        const spreadStep = sibCount === 1 ? 0 : sibIndex - (sibCount - 1) / 2;
        const yStep = r >= 4 ? 124 : 144;
        const y = Math.max(
          92,
          Math.min(
            height - 92,
            sibCount >= 2 ? baseY + spreadStep * yStep * spreadFactor : baseY + dir * 70 * spreadFactor
          )
        );
        const radius = Math.max(20, Math.round(36 - (goal.rank - 2) * 7));

        goalMap.set(goal.id, {
          goal,
          x,
          y,
          radius,
          branchLevel: goal.rank - 1,
          hiddenChildCount: 0,
        });

        // Outgoing curve flows strictly left-to-right from the spine into this prerequisite child
        const startX = adjustedStartingPointX;
        const startY = centerY;
        const dx = x - startX;
        outgoingCurves.set(goal.id, {
          p0: { x: startX, y: startY },
          p1: { x: startX + dx * 0.52, y: startY },
          p2: { x: x - dx * 0.42, y },
          p3: { x, y },
        });
      });
    }
  }

  // Place unmerged/orphan branches clearly rightward away from Rank 2 captions so zero overlap occurs
  orphanGoals.forEach((goal, idx) => {
    const x = adjustedStartingPointX + futureSpan * (0.72 + idx * 0.12);
    const y = idx % 2 === 0 ? height - 122 : 122;
    goalMap.set(goal.id, {
      goal,
      x: Math.min(purposeX - 215, x),
      y,
      radius: 30,
      branchLevel: goal.rank - 1,
      hiddenChildCount: 0,
    });
  });

  // Compute hiddenChildCount after final visibility (exclude descendants collapsed inside completed subtrees)
  for (const pos of goalMap.values()) {
    if (pos.goal.isPurpose) continue;
    const desc = getDescendantGoalIds(goals, pos.goal.id);
    let hidden = 0;
    for (const id of desc) {
      if (!goalMap.has(id) && !consolidatedHiddenIds.has(id)) {
        hidden += 1;
      }
    }
    pos.hiddenChildCount = hidden;
  }

  // Build organic Bézier curves
  const branches: BranchCurve[] = [];

  // Central Sacred Timeline spine (Thick Past line -> Starting Point -> Purpose or open stub)
  const spineEndX = purpose ? purposeX : adjustedStartingPointX + 420;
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
    if (g.isPurpose || pos.isConsolidatedOnSpine || pos.isConsolidatedOnParent) continue;

    const accent = g.appearance.accentColor || (g.isUnmerged ? '#d97757' : '#e5a93c');

    if (g.isUnmerged) {
      // Drifts outward away from the central timeline without curving back in
      const originX = adjustedStartingPointX + futureSpan * 0.52;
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

    // Outgoing curve flows strictly left-to-right from the spine into this node
    // (so prerequisite Rank 3+ children branch forward BEFORE merging into their parent!)
    const parentPos = g.parentId ? goalMap.get(g.parentId) : undefined;
    const isPrerequisiteChild = Boolean(parentPos && !parentPos.goal.isPurpose && pos.x < parentPos.x);
    const startX = adjustedStartingPointX;
    const startY = centerY;
    const dx = pos.x - startX;

    branches.push({
      id: `out-${g.id}`,
      fromGoalId: isPrerequisiteChild ? undefined : parentPos?.goal.id,
      toGoalId: g.id,
      pathD: `M ${startX} ${startY} C ${startX + dx * 0.52} ${startY}, ${pos.x - dx * 0.42} ${pos.y}, ${pos.x} ${pos.y}`,
      rank: g.rank,
      completionRatio: g.completionRatio,
      isUnmerged: false,
      kind: 'outgoing',
      accentColor: accent,
    });

    // Convergence / Merging curve flows left-to-right INTO parent (or Purpose)
    const mergeNode =
      parentPos ||
      (g.mergeTargetId ? goalMap.get(g.mergeTargetId) : undefined) ||
      (purpose ? goalMap.get(purpose.id) : undefined);

    if (mergeNode && mergeNode.goal.id !== g.id) {
      const targetX = mergeNode.goal.isPurpose ? purposeX : mergeNode.x;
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

  // Rule:
  // - If there is a Purpose AND zero remaining unfinished non-purpose goals (including orphans),
  //   Loki reaches the Purpose and conjures his throne there (Season 2 finale).
  // - Otherwise, Loki stands right above the "Where I Stand Now" node.
  const nonPurposeGoals = ranked.filter((g) => !g.isPurpose);
  const hasRemainingGoals = nonPurposeGoals.some(
    (g) => g.isUnmerged || !subtreeCompleteMap.get(g.id)
  );
  const isLokiOnThrone = Boolean(purpose) && !hasRemainingGoals;
  const avatarX = isLokiOnThrone ? purposeX : adjustedStartingPointX;
  const avatarY = isLokiOnThrone ? centerY - 58 : centerY - 18;

  return {
    width,
    height,
    centerY,
    pastStartX,
    startingPointX: adjustedStartingPointX,
    purposeX,
    consolidationRatio,
    avatarProgress,
    avatarX,
    avatarY,
    isLokiOnThrone,
    pastNodes,
    goalNodes: Array.from(goalMap.values()),
    branches,
    startingPointDate: resolveStartingPointDate(lifeRecords, startingPointConfig, goals),
  };
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
