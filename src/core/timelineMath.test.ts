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
