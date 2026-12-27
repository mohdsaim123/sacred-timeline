import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_FRAMES_PER_ROLL,
  canAddFramesToRoll,
  computeConsolidationMetrics,
  computeGoalRanks,
  computeTimelineLayout,
  detectOrphanBranches,
  formatFrameCounter,
  resolveStartingPointDate,
} from './timelineMath';
import { parseLifeRecordsFromCsv, parseLifeRecordsFromJson } from './importers';
import { createSeedDatabase } from './seedData';

test('computes decreasing hierarchy ranks recursively', () => {
  const db = createSeedDatabase();
  const ranked = computeGoalRanks(db.goals);
  const byId = new Map(ranked.map((g) => [g.id, g]));

  assert.equal(byId.get('goal-purpose')?.rank, 1);
  assert.equal(byId.get('goal-craft')?.rank, 2);
  assert.equal(byId.get('goal-patronage')?.rank, 2);
  assert.equal(byId.get('goal-cinema')?.rank, 3);
  assert.equal(byId.get('goal-materials')?.rank, 3);
});

test('detects orphaned unmerged branches accurately', () => {
  const db = createSeedDatabase();
  const orphans = detectOrphanBranches(db.goals);
  assert.equal(orphans.length, 1);
  assert.equal(orphans[0].id, 'goal-orphan-audio');
});

test('consolidation ratio and avatar progress increase as tiny milestones unlock', () => {
  const db = createSeedDatabase();
  const before = computeConsolidationMetrics(db.goals);

  const updatedGoals = db.goals.map((g) =>
    g.id === 'goal-craft'
      ? { ...g, milestones: g.milestones.map((m) => ({ ...m, completed: true })) }
      : g
  );
  const after = computeConsolidationMetrics(updatedGoals);

  assert.ok(after.completedMilestones > before.completedMilestones);
  assert.ok(after.consolidationRatio > before.consolidationRatio);
  assert.ok(after.avatarProgress > before.avatarProgress);
});

test('branches tighten closer to central axis when consolidation increases', () => {
  const db = createSeedDatabase();
  const initialLayout = computeTimelineLayout(db.lifeRecords, db.goals, db.startingPoint);
  const initialCraft = initialLayout.goalNodes.find((n) => n.goal.id === 'goal-craft')!;
  const initialDist = Math.abs(initialCraft.y - initialLayout.centerY);

  const allDoneGoals = db.goals.map((g) => ({
    ...g,
    milestones: g.milestones.map((m) => ({ ...m, completed: true })),
  }));
  const doneLayout = computeTimelineLayout(db.lifeRecords, allDoneGoals, db.startingPoint);
  const doneCraft = doneLayout.goalNodes.find((n) => n.goal.id === 'goal-craft')!;
  const doneDist = Math.abs(doneCraft.y - doneLayout.centerY);

  assert.ok(doneDist < initialDist, `expected tightened distance ${doneDist} < ${initialDist}`);
});

test('resolves starting point automatically from latest record or manually', () => {
  const db = createSeedDatabase();
  const autoDate = resolveStartingPointDate(db.lifeRecords, { mode: 'auto', label: 'Now' });
  assert.equal(autoDate, '2026-02-10');

  const manualDate = resolveStartingPointDate(db.lifeRecords, {
    mode: 'manual',
    manualDate: '2025-12-31',
    label: 'Custom',
  });
  assert.equal(manualDate, '2025-12-31');
});

test('enforces strictly max 50 items per film roll', () => {
  const db = createSeedDatabase();
  const roll = {
    ...db.filmRolls[0],
    frames: Array.from({ length: 47 }, (_, i) => ({
      id: `f-${i}`,
      name: `Frame ${i}`,
      mediaType: 'image' as const,
      mediaKey: 'test',
      mimeType: 'image/jpeg',
      capturedAt: '2026-01-01',
    })),
  };

  const result = canAddFramesToRoll(roll, 8);
  assert.equal(MAX_FRAMES_PER_ROLL, 50);
  assert.equal(result.allowed, 3);
  assert.equal(result.rejected, 5);
  assert.equal(result.isFull, false);

  assert.equal(formatFrameCounter(4, 18, 50), '05 / 50');
  assert.equal(formatFrameCounter(0, 0, 50), '00 / 50');
});

test('parses LinkedIn Positions CSV and JSON imports', () => {
  const csv = `Company Name,Title,Description,Started On,Finished On
"Studio Forma","Senior Architect","Led timber pavilion design","2023-01","2025-06"
"Solar Lab","Intern","Built daylight scripts","2021","2022"`;

  const parsedCsv = parseLifeRecordsFromCsv(csv);
  assert.equal(parsedCsv.length, 2);
  assert.equal(parsedCsv[0].category, 'Work Experience & Internships');
  assert.equal(parsedCsv[0].organization, 'Studio Forma');
  assert.equal(parsedCsv[0].startDate, '2023-01-01');
  assert.equal(parsedCsv[1].startDate, '2021-01-01');

  const json = JSON.stringify([
    { title: 'Keynote Speaker', category: 'Events Hosted / Organized', organization: 'Expo', startDate: '2024-09-01', description: 'Main stage' },
  ]);
  const parsedJson = parseLifeRecordsFromJson(json);
  assert.equal(parsedJson.length, 1);
  assert.equal(parsedJson[0].category, 'Events Hosted / Organized');
});

test('aligns all past life records neatly along the single central thick line', () => {
  const db = createSeedDatabase();
  const layout = computeTimelineLayout(db.lifeRecords, db.goals, db.startingPoint);
  assert.ok(layout.pastNodes.length >= 2);
  for (let i = 0; i < layout.pastNodes.length; i++) {
    assert.equal(layout.pastNodes[i].y, layout.centerY);
    if (i > 0) {
      assert.ok(
        layout.pastNodes[i].x > layout.pastNodes[i - 1].x,
        'past nodes must progress strictly left-to-right chronologically'
      );
    }
  }
});

test('semantic zoom shows only Rank 2 + Purpose when zoomed out and reveals Rank 3+ when zoomed in', () => {
  const db = createSeedDatabase();
  const zoomedOut = computeTimelineLayout(db.lifeRecords, db.goals, db.startingPoint, { zoom: 0.65 });
  const zoomedOutIds = new Set(zoomedOut.goalNodes.map((n) => n.goal.id));
  assert.ok(zoomedOutIds.has('goal-purpose'));
  assert.ok(zoomedOutIds.has('goal-craft'));
  assert.ok(zoomedOutIds.has('goal-patronage'));
  assert.ok(!zoomedOutIds.has('goal-cinema'), 'Rank 3 should be hidden when zoomed out');
  assert.ok(!zoomedOutIds.has('goal-materials'), 'Rank 3 should be hidden when zoomed out');
  const craftNode = zoomedOut.goalNodes.find((n) => n.goal.id === 'goal-craft')!;
  assert.equal(craftNode.hiddenChildCount, 2);

  const focused = computeTimelineLayout(db.lifeRecords, db.goals, db.startingPoint, {
    zoom: 0.65,
    focusedBranchId: 'goal-craft',
  });
  const focusedIds = new Set(focused.goalNodes.map((n) => n.goal.id));
  assert.ok(focusedIds.has('goal-cinema'));
  assert.ok(focusedIds.has('goal-materials'));

  const zoomedIn = computeTimelineLayout(db.lifeRecords, db.goals, db.startingPoint, { zoom: 1.0 });
  const zoomedInIds = new Set(zoomedIn.goalNodes.map((n) => n.goal.id));
  assert.ok(zoomedInIds.has('goal-cinema'));
  assert.ok(zoomedInIds.has('goal-materials'));
});

test('pruneSubgoalBranch removes target and all nested children while preserving Purpose and siblings', async () => {
  const { pruneSubgoalBranch, resetFutureTimeline } = await import('./timelineMath');
  const db = createSeedDatabase();

  const pruned = pruneSubgoalBranch(db.goals, 'goal-craft');
  assert.ok(pruned.prunedIds.includes('goal-craft'));
  assert.ok(pruned.prunedIds.includes('goal-cinema'));
  assert.ok(pruned.prunedIds.includes('goal-materials'));
  assert.ok(pruned.remaining.some((g) => g.id === 'goal-purpose'));
  assert.ok(pruned.remaining.some((g) => g.id === 'goal-patronage'));
  assert.ok(!pruned.remaining.some((g) => g.id === 'goal-cinema'));

  // Refuses to delete Rank 1 Purpose directly
  const refused = pruneSubgoalBranch(db.goals, 'goal-purpose');
  assert.equal(refused.prunedIds.length, 0);

  // Reset future clears goals while layout keeps past archive intact
  const emptyFuture = resetFutureTimeline();
  assert.equal(emptyFuture.length, 0);
  const afterReset = computeTimelineLayout(db.lifeRecords, emptyFuture, db.startingPoint);
  assert.equal(afterReset.pastNodes.length, db.lifeRecords.length);
  assert.equal(afterReset.goalNodes.length, 0);
});

test('orders unfinished Rank 2 goals by targetDate and merges completed goals chronologically by completedDate', () => {
  const base = createSeedDatabase();
  const makeGoal = (id: string, title: string, targetDate: string, parentId = 'goal-purpose') => ({
    id,
    title,
    description: '',
    notes: '',
    parentId,
    mergeTargetId: parentId,
    isPurpose: false,
    isOrphan: false,
    targetDate,
    completed: false,
    appearance: { type: '3d-preset' as const, presetId: 'orbital-core' as const, accentColor: '#f2b949' },
    milestones: [{ id: `ms-${id}`, title: 'Step 1', completed: false }],
    chatHistory: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });

  const purpose = base.goals.find((g) => g.isPurpose)!;
  const g1 = makeGoal('g1', 'Goal 1', '2027-03-01');
  const g2 = makeGoal('g2', 'Goal 2', '2027-06-01');
  const g3 = makeGoal('g3', 'Goal 3', '2027-09-01');

  // Initially all unfinished -> ordered left-to-right by targetDate (g1 < g2 < g3)
  const initial = computeTimelineLayout(base.lifeRecords, [purpose, g3, g1, g2], base.startingPoint);
  const n1 = initial.goalNodes.find((n) => n.goal.id === 'g1')!;
  const n2 = initial.goalNodes.find((n) => n.goal.id === 'g2')!;
  const n3 = initial.goalNodes.find((n) => n.goal.id === 'g3')!;
  assert.ok(n1.x < n2.x && n2.x < n3.x, 'unfinished Rank 2 nodes must be sorted by targetDate');

  // Complete g1 (2025-10-01 — slots inside past history!) and g3 (2026-08-15 — after latest past record 2026-02-10)
  // Leave g2 unfinished -> stays a curved branch
  const updatedGoals = [
    purpose,
    { ...g1, completed: true, completedDate: '2025-10-01' },
    g2,
    { ...g3, completed: true, completedDate: '2026-08-15' },
  ];
  const after = computeTimelineLayout(base.lifeRecords, updatedGoals, base.startingPoint);
  const after1 = after.goalNodes.find((n) => n.goal.id === 'g1')!;
  const after2 = after.goalNodes.find((n) => n.goal.id === 'g2')!;
  const after3 = after.goalNodes.find((n) => n.goal.id === 'g3')!;

  assert.equal(after1.isConsolidatedOnSpine, true);
  assert.equal(after1.y, after.centerY);
  assert.equal(after3.isConsolidatedOnSpine, true);
  assert.equal(after3.y, after.centerY);
  assert.ok(!after2.isConsolidatedOnSpine, 'unfinished Goal 2 must remain a branch');
  assert.ok(after1.x < after3.x, 'completed Goal 1 must appear before Goal 3 on the main spine');

  // Check g1 (2025-10-01) slots between 2025-04 and 2026-02 past records
  const past2025 = after.pastNodes.find((p) => p.record.startDate.startsWith('2025-04'))!;
  const past2026 = after.pastNodes.find((p) => p.record.startDate.startsWith('2026-02'))!;
  assert.ok(past2025.x < after1.x && after1.x < past2026.x, 'completed goal must interleave chronologically with life archive');
  assert.equal(after.startingPointDate, '2026-08-15');
  assert.ok(!after.branches.some((b) => b.id === 'out-g1' || b.id === 'merge-g1'));
  assert.ok(!after.branches.some((b) => b.id === 'out-g3' || b.id === 'merge-g3'));
  assert.ok(after.branches.some((b) => b.id === 'out-g2'));
});

test('hierarchical merging: completed Rank 3 merges onto Rank 2 curve; Rank 2 merges onto spine only when all children complete', () => {
  const base = createSeedDatabase();
  const purpose = base.goals.find((g) => g.isPurpose)!;
  const r2 = {
    id: 'r2',
    title: 'Parent Rank 2',
    description: '',
    notes: '',
    parentId: purpose.id,
    mergeTargetId: purpose.id,
    isPurpose: false,
    targetDate: '2027-06-01',
    completed: true,
    completedDate: '2026-05-01',
    appearance: { type: '3d-preset' as const, presetId: 'orbital-core' as const, accentColor: '#f2b949' },
    milestones: [{ id: 'm-r2', title: 'Parent step', completed: true }],
    chatHistory: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
  const r3Done = {
    ...r2,
    id: 'r3-done',
    title: 'Done Child',
    parentId: 'r2',
    mergeTargetId: 'r2',
    completed: true,
    completedDate: '2026-03-01',
    milestones: [{ id: 'm-r3d', title: 'Done child step', completed: true }],
  };
  const r3Open = {
    ...r2,
    id: 'r3-open',
    title: 'Open Child',
    parentId: 'r2',
    mergeTargetId: 'r2',
    completed: false,
    completedDate: undefined,
    milestones: [{ id: 'm-r3o', title: 'Open child step', completed: false }],
  };

  // Even though r2 itself is marked complete, r3Open is still unfinished -> r2 stays branched, r3Done merges onto r2!
  const partial = computeTimelineLayout(base.lifeRecords, [purpose, r2, r3Done, r3Open], base.startingPoint, { zoom: 0.65 });
  const r2Pos = partial.goalNodes.find((n) => n.goal.id === 'r2')!;
  const r3DonePos = partial.goalNodes.find((n) => n.goal.id === 'r3-done')!;
  assert.ok(!r2Pos.isConsolidatedOnSpine, 'r2 must stay branched while r3-open is unfinished');
  assert.equal(r3DonePos.isConsolidatedOnParent, true, 'completed r3-done must merge onto r2 branch curve');
  assert.equal(r3DonePos.consolidatedParentId, 'r2');
  assert.ok(!partial.branches.some((b) => b.id === 'out-r3-done' || b.id === 'merge-r3-done'));

  // Now complete r3Open too -> whole r2 subtree is complete -> r2 merges onto Rank 1 main spine and children collapse inside it!
  const allDone = computeTimelineLayout(
    base.lifeRecords,
    [purpose, r2, r3Done, { ...r3Open, completed: true, completedDate: '2026-04-01' }],
    base.startingPoint,
    { zoom: 0.65 }
  );
  const r2Final = allDone.goalNodes.find((n) => n.goal.id === 'r2')!;
  assert.equal(r2Final.isConsolidatedOnSpine, true, 'r2 must merge onto main spine once all descendants complete');
  assert.equal(r2Final.y, allDone.centerY);
  assert.ok(!allDone.goalNodes.some((n) => n.goal.id === 'r3-done'));
  assert.ok(!allDone.goalNodes.some((n) => n.goal.id === 'r3-open'));
});

test('Loki stays right above Where I Stand Now when goals remain, and takes his throne at Purpose when all complete', () => {
  const base = createSeedDatabase();
  const purpose = base.goals.find((g) => g.isPurpose)!;
  const openGoal = {
    id: 'open-1',
    title: 'Remaining Goal',
    description: '',
    notes: '',
    parentId: purpose.id,
    mergeTargetId: purpose.id,
    isPurpose: false,
    targetDate: '2027-06-01',
    completed: false,
    appearance: { type: '3d-preset' as const, presetId: 'orbital-core' as const, accentColor: '#f2b949' },
    milestones: [{ id: 'm1', title: 'Do it', completed: false }],
    chatHistory: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  // While any goal remains unfinished -> Loki stays pinned directly above Where I Stand Now
  const withOpen = computeTimelineLayout(base.lifeRecords, [purpose, openGoal], base.startingPoint);
  assert.equal(withOpen.isLokiOnThrone, false);
  assert.equal(withOpen.avatarX, withOpen.startingPointX);
  assert.ok(withOpen.avatarY < withOpen.centerY);

  // Once all non-purpose goals are completed -> Loki moves to Purpose and sits on his throne
  const doneGoal = { ...openGoal, completed: true, completedDate: '2026-09-01' };
  const allComplete = computeTimelineLayout(base.lifeRecords, [purpose, doneGoal], base.startingPoint);
  assert.equal(allComplete.isLokiOnThrone, true);
  assert.equal(allComplete.avatarX, allComplete.purposeX);
  assert.ok(allComplete.avatarY < allComplete.centerY - 40);
});

test('prerequisite child goals (Rank 3+) are always placed strictly BEFORE (left of) their parent node', () => {
  const base = createSeedDatabase();
  const purpose = base.goals.find((g) => g.isPurpose)!;
  const btech = {
    id: 'btech',
    title: 'Complete BTech',
    description: '',
    notes: '',
    parentId: purpose.id,
    mergeTargetId: purpose.id,
    isPurpose: false,
    targetDate: '2027-05-01',
    completed: false,
    appearance: { type: '3d-preset' as const, presetId: 'orbital-core' as const, accentColor: '#f2b949' },
    milestones: [],
    chatHistory: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
  // Even if child targetDate is set later than parent, it must STILL sit before (left of) parent
  const cg = { ...btech, id: 'cg', title: 'Get 8 CG', parentId: 'btech', mergeTargetId: 'btech', targetDate: '2028-01-01' };
  const intern = { ...btech, id: 'intern', title: 'Do Internship', parentId: 'btech', mergeTargetId: 'btech', targetDate: '2029-01-01' };

  const layout = computeTimelineLayout(base.lifeRecords, [purpose, btech, cg, intern], base.startingPoint, { zoom: 1.0 });
  const btechPos = layout.goalNodes.find((n) => n.goal.id === 'btech')!;
  const cgPos = layout.goalNodes.find((n) => n.goal.id === 'cg')!;
  const internPos = layout.goalNodes.find((n) => n.goal.id === 'intern')!;

  assert.ok(cgPos.x < btechPos.x, `expected cg (${cgPos.x}) < btech (${btechPos.x})`);
  assert.ok(internPos.x < btechPos.x, `expected intern (${internPos.x}) < btech (${btechPos.x})`);
  assert.ok(cgPos.x < internPos.x, 'children should still order left-to-right by their own targetDate');
});

test('explicit expandedBranchIds ignores zoom level and reveals only expanded nodes children', () => {
  const base = createSeedDatabase();
  const purpose = base.goals.find((g) => g.isPurpose)!;
  const mk = (id: string, parentId: string) => ({
    id,
    title: id,
    description: '',
    notes: '',
    parentId,
    mergeTargetId: parentId,
    isPurpose: false,
    targetDate: '2027-06-01',
    completed: false,
    appearance: { type: '3d-preset' as const, presetId: 'orbital-core' as const, accentColor: '#f2b949' },
    milestones: [],
    chatHistory: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });
  const r2 = mk('r2', purpose.id);
  const r3 = mk('r3', 'r2');
  const r4 = mk('r4', 'r3');
  const goals = [purpose, r2, r3, r4];

  // Collapsed by default even at high zoom (1.4)
  const none = computeTimelineLayout(base.lifeRecords, goals, base.startingPoint, { zoom: 1.4, expandedBranchIds: [] });
  assert.ok(!none.goalNodes.some((n) => n.goal.id === 'r3'));
  assert.ok(!none.goalNodes.some((n) => n.goal.id === 'r4'));

  // Expanding r2 reveals r3 only
  const onlyR2 = computeTimelineLayout(base.lifeRecords, goals, base.startingPoint, { zoom: 0.5, expandedBranchIds: ['r2'] });
  assert.ok(onlyR2.goalNodes.some((n) => n.goal.id === 'r3'));
  assert.ok(!onlyR2.goalNodes.some((n) => n.goal.id === 'r4'));

  // Expanding both r2 and r3 reveals r4 as well
  const both = computeTimelineLayout(base.lifeRecords, goals, base.startingPoint, { zoom: 0.5, expandedBranchIds: ['r2', 'r3'] });
  assert.ok(both.goalNodes.some((n) => n.goal.id === 'r3'));
  assert.ok(both.goalNodes.some((n) => n.goal.id === 'r4'));
});
