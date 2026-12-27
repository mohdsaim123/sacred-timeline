import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  AvatarConfig,
  FilmRoll,
  GoalNode,
  LifeDatabase,
  LifeRecord,
  StartingPointConfig,
  StorageStatus,
  SuggestedGoal,
} from './core/types';
import {
  computeGoalRanks,
  createId,
  pruneSubgoalBranch,
  resetFutureTimeline,
} from './core/timelineMath';
import { createSeedDatabase } from './core/seedData';
import { storageManager } from './storage/storageManager';
import { Header } from './components/Header';
import { SacredTimeline } from './components/SacredTimeline';
import { GoalWorkspaceModal } from './components/GoalWorkspaceModal';
import { LifeArchiveDrawer } from './components/LifeArchiveDrawer';
import { AISuggestionsModal } from './components/AISuggestionsModal';
import { AISettingsModal } from './components/AISettingsModal';
import { AvatarSettingsModal } from './components/AvatarSettingsModal';
import { StorageSettingsModal } from './components/StorageSettingsModal';
import { TimeTheaterSection } from './components/TimeTheaterSection';
import { FilmRollModal } from './components/FilmRollModal';
import { TvaPruneEffectOverlay } from './components/TvaCharacters';
import { AIConfig, getProviderMeta, loadAIConfig } from './core/aiConfig';

export default function App() {
  const [database, setDatabase] = useState<LifeDatabase>(() => createSeedDatabase());
  const [storageStatus, setStorageStatus] = useState<StorageStatus>(() => storageManager.getStatus());
  const [hydrated, setHydrated] = useState(false);

  // Overlays & modals
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => loadAIConfig());
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [suggestionsModal, setSuggestionsModal] = useState<{
    mode: 'suggest' | 'merge-orphan';
    orphanId?: string;
  } | null>(null);
  const [filmModal, setFilmModal] = useState<{ open: boolean; rollId: string | null }>({
    open: false,
    rollId: null,
  });

  // Miniature Loki celebration & TVA prune overlay state
  const [celebrationSeq, setCelebrationSeq] = useState(0);
  const [lastCelebrationText, setLastCelebrationText] = useState<string | null>(null);
  const [pruneEffect, setPruneEffect] = useState<{ label: string; mode: 'branch' | 'purpose' } | null>(null);

  // Hydrate initial database from IndexedDB sandbox
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const saved = await storageManager.sandbox.loadDatabase();
        if (mounted && saved) {
          setDatabase(saved);
        } else if (mounted) {
          const seed = createSeedDatabase();
          await storageManager.sandbox.saveDatabase(seed);
          setDatabase(seed);
        }
        if (mounted) setStorageStatus(storageManager.getStatus());
      } catch (err) {
        console.error('Failed to hydrate database:', err);
      } finally {
        if (mounted) setHydrated(true);
      }
    })();
    return () => {
      mounted = false;
      storageManager.revokeObjectUrls();
    };
  }, []);

  // Persist changes to active storage adapter
  const persistDb = useCallback((updater: (prev: LifeDatabase) => LifeDatabase) => {
    setDatabase((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      storageManager
        .saveDatabase(next)
        .then(() => setStorageStatus(storageManager.getStatus()))
        .catch((err) => console.error('Failed to persist database:', err));
      return next;
    });
  }, []);

  // Global Esc shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (selectedGoalId) setSelectedGoalId(null);
      else if (suggestionsModal) setSuggestionsModal(null);
      else if (filmModal.open) setFilmModal({ open: false, rollId: null });
      else if (archiveOpen) setArchiveOpen(false);
      else if (storageOpen) setStorageOpen(false);
      else if (aiSettingsOpen) setAiSettingsOpen(false);
      else if (avatarOpen) setAvatarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGoalId, suggestionsModal, filmModal.open, archiveOpen, storageOpen, aiSettingsOpen, avatarOpen]);

  const rankedGoals = useMemo(() => computeGoalRanks(database.goals), [database.goals]);
  const purpose = useMemo(() => database.goals.find((g) => g.isPurpose) ?? null, [database.goals]);
  const selectedGoal = useMemo(
    () => rankedGoals.find((g) => g.id === selectedGoalId) ?? null,
    [rankedGoals, selectedGoalId]
  );
  const orphanTarget = useMemo(
    () => rankedGoals.find((g) => g.id === suggestionsModal?.orphanId) ?? null,
    [rankedGoals, suggestionsModal]
  );
  const editingRoll = useMemo(
    () => database.filmRolls.find((r) => r.id === filmModal.rollId) ?? null,
    [database.filmRolls, filmModal.rollId]
  );

  const resolveMedia = useCallback((key: string | undefined) => storageManager.resolveMediaUrl(key), []);

  const triggerCelebration = useCallback((milestoneTitle: string) => {
    setCelebrationSeq((s) => s + 1);
    setLastCelebrationText(`Unlocked: "${milestoneTitle}" — Loki moved forward`);
    window.setTimeout(() => {
      setLastCelebrationText((curr) => (curr?.includes(milestoneTitle) ? null : curr));
    }, 3200);
  }, []);

  const triggerPruneEffect = useCallback((label: string, mode: 'branch' | 'purpose') => {
    setPruneEffect({ label, mode });
    window.setTimeout(() => {
      setPruneEffect((curr) => (curr?.label === label ? null : curr));
    }, mode === 'purpose' ? 1300 : 900);
  }, []);

  // Goal Handlers
  const handleUpdateGoal = useCallback(
    (goalId: string, updater: (prev: GoalNode) => GoalNode) => {
      persistDb((prev) => ({
        ...prev,
        isSampleData: false,
        goals: prev.goals.map((g) => (g.id === goalId ? updater(g) : g)),
      }));
    },
    [persistDb]
  );

  const handleToggleMilestone = useCallback(
    (goalId: string, milestoneId: string) => {
      let unlockedTitle: string | null = null;
      persistDb((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== goalId) return g;
          const nextMilestones = g.milestones.map((m) => {
            if (m.id !== milestoneId) return m;
            const nextCompleted = !m.completed;
            if (nextCompleted) unlockedTitle = m.title;
            return {
              ...m,
              completed: nextCompleted,
              completedAt: nextCompleted ? new Date().toISOString() : undefined,
            };
          });
          const allDone = nextMilestones.length > 0 && nextMilestones.every((m) => m.completed);
          return {
            ...g,
            completed: allDone,
            completedDate: allDone
              ? g.completedDate || new Date().toISOString().slice(0, 10)
              : g.completedDate,
            updatedAt: new Date().toISOString(),
            milestones: nextMilestones,
          };
        }),
      }));
      if (unlockedTitle) {
        triggerCelebration(unlockedTitle);
      }
    },
    [persistDb, triggerCelebration]
  );

  const handleAddGoal = useCallback(
    (parentId: string | null, title: string, description: string, targetDate: string, milestones: string[] = []) => {
      const now = new Date().toISOString();
      const targetParent = parentId || purpose?.id || null;
      const newGoal: GoalNode = {
        id: createId('goal'),
        title,
        description,
        notes: '',
        parentId: targetParent,
        mergeTargetId: targetParent,
        isPurpose: false,
        isOrphan: false,
        targetDate: targetDate || '2027-12-01',
        completed: false,
        memoryPhotos: [],
        appearance: {
          type: '3d-preset',
          presetId: 'orbital-core',
          accentColor: '#f2b949',
        },
        milestones: milestones.map((m) => ({
          id: createId('ms'),
          title: m,
          completed: false,
        })),
        chatHistory: [],
        createdAt: now,
        updatedAt: now,
      };
      persistDb((prev) => ({
        ...prev,
        isSampleData: false,
        goals: [...prev.goals, newGoal],
      }));
      return newGoal.id;
    },
    [persistDb, purpose?.id]
  );

  const handleCreatePurpose = useCallback(() => {
    const now = new Date().toISOString();
    const newPurpose: GoalNode = {
      id: createId('goal-purpose'),
      title: 'Define Your Ultimate Purpose',
      description: 'Articulate your long-term destination at the end of the Sacred Timeline.',
      notes: '',
      parentId: null,
      mergeTargetId: null,
      isPurpose: true,
      targetDate: '2030-01-01',
      completed: false,
      memoryPhotos: [],
      appearance: {
        type: '3d-preset',
        presetId: 'monolith-prism',
        accentColor: '#f8d47b',
      },
      milestones: [
        { id: createId('ms'), title: 'Write down your core vision', completed: false },
      ],
      chatHistory: [],
      createdAt: now,
      updatedAt: now,
    };
    persistDb((prev) => ({
      ...prev,
      isSampleData: false,
      goals: [newPurpose, ...prev.goals],
    }));
    setSelectedGoalId(newPurpose.id);
  }, [persistDb]);

  // TVA Prune Branch: removes subgoal + all nested child sub-branches with disintegration effect
  const handlePruneBranch = useCallback(
    (goalId: string, title: string) => {
      triggerPruneEffect(title, 'branch');
      setSelectedGoalId(null);
      window.setTimeout(() => {
        persistDb((prev) => ({
          ...prev,
          isSampleData: false,
          goals: pruneSubgoalBranch(prev.goals, goalId).remaining,
        }));
      }, 280);
    },
    [persistDb, triggerPruneEffect]
  );

  // TVA Prune Purpose / Reset Future Timeline: wipes ONLY future goals, keeps 100% of past life archive
  const handleResetFuture = useCallback(() => {
    triggerPruneEffect('Future timeline pruned · Past preserved', 'purpose');
    setSelectedGoalId(null);
    window.setTimeout(() => {
      persistDb((prev) => ({
        ...prev,
        isSampleData: false,
        goals: resetFutureTimeline(),
      }));
    }, 360);
  }, [persistDb, triggerPruneEffect]);

  const handleAdoptSuggestedGoal = useCallback(
    (s: SuggestedGoal, parentId: string) => {
      handleAddGoal(parentId || purpose?.id || null, s.title, s.description, s.targetDate, s.milestones);
    },
    [handleAddGoal, purpose?.id]
  );

  const handleMergeOrphan = useCallback(
    (orphanId: string, targetGoalId: string, extraMilestones: string[]) => {
      persistDb((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id !== orphanId) return g;
          return {
            ...g,
            parentId: targetGoalId,
            mergeTargetId: targetGoalId,
            isOrphan: false,
            appearance: {
              ...g.appearance,
              accentColor: '#f2b949',
            },
            milestones: [
              ...g.milestones,
              ...extraMilestones.map((m) => ({
                id: createId('ms'),
                title: m,
                completed: false,
              })),
            ],
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      setSuggestionsModal(null);
      triggerCelebration('Branch merged into Sacred Timeline');
    },
    [persistDb, triggerCelebration]
  );

  const handleAddLifeRecords = useCallback(
    (newRecords: LifeRecord[]) => {
      persistDb((prev) => ({
        ...prev,
        isSampleData: false,
        lifeRecords: [...prev.lifeRecords, ...newRecords],
      }));
    },
    [persistDb]
  );

  const handleDeleteLifeRecord = useCallback(
    (id: string) => {
      persistDb((prev) => ({
        ...prev,
        lifeRecords: prev.lifeRecords.filter((r) => r.id !== id),
      }));
    },
    [persistDb]
  );

  const handleUpdateStartingPoint = useCallback(
    (next: StartingPointConfig) => {
      persistDb((prev) => ({ ...prev, startingPoint: next }));
    },
    [persistDb]
  );

  const handleUpdateAvatar = useCallback(
    (next: AvatarConfig) => {
      persistDb((prev) => ({ ...prev, avatar: next }));
    },
    [persistDb]
  );

  const handleCreateRoll = useCallback(
    (roll: FilmRoll) => {
      persistDb((prev) => ({
        ...prev,
        isSampleData: false,
        filmRolls: [roll, ...prev.filmRolls],
      }));
    },
    [persistDb]
  );

  const handleUpdateRoll = useCallback(
    (rollId: string, updater: (prev: FilmRoll) => FilmRoll) => {
      persistDb((prev) => ({
        ...prev,
        filmRolls: prev.filmRolls.map((r) => (r.id === rollId ? updater(r) : r)),
      }));
    },
    [persistDb]
  );

  const handleDeleteRoll = useCallback(
    (rollId: string) => {
      persistDb((prev) => ({
        ...prev,
        filmRolls: prev.filmRolls.filter((r) => r.id !== rollId),
      }));
    },
    [persistDb]
  );

  // Storage connection actions
  const handleConnectLocalFolder = async () => {
    await storageManager.localFs.connectWithPicker();
    storageManager.setMode('local-fs');
    const existing = await storageManager.localFs.loadDatabase();
    if (existing) {
      setDatabase(existing);
    } else {
      await storageManager.localFs.saveDatabase(database);
    }
    setStorageStatus(storageManager.getStatus());
  };

  const handleConnectGoogleDrive = async (clientId: string) => {
    await storageManager.googleDrive.connect(clientId);
    storageManager.setMode('google-drive');
    const existing = await storageManager.googleDrive.loadDatabase();
    if (existing) {
      setDatabase(existing);
    } else {
      await storageManager.googleDrive.saveDatabase(database);
    }
    setStorageStatus(storageManager.getStatus());
  };

  const handleDisconnectToSandbox = () => {
    storageManager.googleDrive.disconnect();
    storageManager.setMode('sandbox');
    setStorageStatus(storageManager.getStatus());
  };

  const handleClearSampleData = async () => {
    await storageManager.clearActiveDatabase();
    const now = new Date().toISOString();
    const cleanDb: LifeDatabase = {
      version: 1,
      updatedAt: now,
      isSampleData: false,
      startingPoint: { mode: 'auto', label: 'Where I Stand Now' },
      avatar: { mode: '3d-preset', name: 'Loki', presetId: 'traveler-totem' },
      lifeRecords: [],
      goals: [
        {
          id: createId('goal'),
          title: 'Define Your Ultimate Purpose',
          description: 'Click this Rank 1 node to articulate your long-term destination.',
          notes: '',
          parentId: null,
          mergeTargetId: null,
          isPurpose: true,
          targetDate: '2030-01-01',
          appearance: { type: '3d-preset', presetId: 'monolith-prism', accentColor: '#f8d47b' },
          milestones: [{ id: createId('ms'), title: 'Write down your core vision', completed: false }],
          chatHistory: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
      filmRolls: [],
    };
    setDatabase(cleanDb);
    await storageManager.saveDatabase(cleanDb);
    setStorageStatus(storageManager.getStatus());
  };

  const handleRestoreSampleData = async () => {
    const seed = createSeedDatabase();
    setDatabase(seed);
    await storageManager.saveDatabase(seed);
    setStorageStatus(storageManager.getStatus());
  };

  const scrollToTimeline = () => {
    document.getElementById('sacred-timeline-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToTheater = () => {
    document.getElementById('time-theater-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full bg-[#0c0a09] text-[#f4ece0] flex flex-col" data-hydrated={hydrated}>
      <Header
        storageStatus={storageStatus}
        aiLabel={getProviderMeta(aiConfig.provider).shortLabel}
        onJumpTimeline={scrollToTimeline}
        onJumpTheater={scrollToTheater}
        onOpenArchive={() => setArchiveOpen(true)}
        onOpenStorage={() => setStorageOpen(true)}
        onOpenAISettings={() => setAiSettingsOpen(true)}
        onOpenSuggestions={() => setSuggestionsModal({ mode: 'suggest' })}
      />

      <main className="flex-1 w-full">
        {/* Section 1: Clean Loki / TVA Sacred Timeline with Semantic Zoom */}
        <SacredTimeline
          lifeRecords={database.lifeRecords}
          goals={database.goals}
          startingPoint={database.startingPoint}
          avatar={database.avatar}
          storageStatus={storageStatus}
          selectedGoalId={selectedGoalId}
          celebrationSeq={celebrationSeq}
          lastCelebrationText={lastCelebrationText}
          resolveMedia={resolveMedia}
          onSelectGoal={(id) => setSelectedGoalId(id)}
          onAddRootGoal={() => {
            const newId = handleAddGoal(
              purpose?.id || null,
              'New Goal Branch',
              'Define your objective and milestones inside this workspace.',
              '2027-09-01'
            );
            setSelectedGoalId(newId);
          }}
          onCreatePurpose={handleCreatePurpose}
          onPruneBranch={handlePruneBranch}
          onOpenArchive={() => setArchiveOpen(true)}
          onOpenStorage={() => setStorageOpen(true)}
          onOpenAvatarModal={() => setAvatarOpen(true)}
          onRequestOrphanMerge={(orphanId) => setSuggestionsModal({ mode: 'merge-orphan', orphanId })}
          onScrollToTheater={scrollToTheater}
        />

        {/* Section 2: Interactive TVA Time Theater */}
        <TimeTheaterSection
          filmRolls={database.filmRolls}
          resolveMedia={resolveMedia}
          onOpenCreateRoll={() => setFilmModal({ open: true, rollId: null })}
          onManageRoll={(roll) => setFilmModal({ open: true, rollId: roll.id })}
        />
      </main>

      {/* TVA Temporal Pruning Disintegration Effect Overlay */}
      <TvaPruneEffectOverlay
        label={pruneEffect?.label ?? null}
        mode={pruneEffect?.mode ?? 'branch'}
      />

      {/* Modals & Drawers */}
      <AnimatePresence>
        {selectedGoal && (
          <GoalWorkspaceModal
            goal={selectedGoal}
            allGoals={rankedGoals}
            purpose={purpose}
            lifeRecords={database.lifeRecords}
            resolveMedia={resolveMedia}
            onSaveMedia={(file) => storageManager.saveMedia('goal_assets', file.name, file)}
            onClose={() => setSelectedGoalId(null)}
            onUpdateGoal={handleUpdateGoal}
            onToggleMilestone={handleToggleMilestone}
            onAddChildGoal={(parentId, title, description, targetDate, ms) => {
              handleAddGoal(parentId, title, description, targetDate, ms);
            }}
            onGoalCompleted={(title) => triggerCelebration(title)}
            onAddLifeRecord={(record) => handleAddLifeRecords([record])}
            onPruneBranch={handlePruneBranch}
            onResetFuture={handleResetFuture}
            onSelectGoal={(id) => setSelectedGoalId(id)}
            onRequestOrphanMerge={(orphanId) => {
              setSelectedGoalId(null);
              setSuggestionsModal({ mode: 'merge-orphan', orphanId });
            }}
          />
        )}

        {archiveOpen && (
          <LifeArchiveDrawer
            records={database.lifeRecords}
            startingPoint={database.startingPoint}
            onSaveMedia={(file) => storageManager.saveMedia('goal_assets', file.name, file)}
            onAddRecords={handleAddLifeRecords}
            onDeleteRecord={handleDeleteLifeRecord}
            onUpdateStartingPoint={handleUpdateStartingPoint}
            onClose={() => setArchiveOpen(false)}
          />
        )}

        {suggestionsModal && (
          <AISuggestionsModal
            mode={suggestionsModal.mode}
            orphanGoal={orphanTarget}
            purpose={purpose}
            goals={rankedGoals}
            lifeRecords={database.lifeRecords}
            onAdoptGoal={handleAdoptSuggestedGoal}
            onMergeOrphan={handleMergeOrphan}
            onClose={() => setSuggestionsModal(null)}
          />
        )}

        {avatarOpen && (
          <AvatarSettingsModal
            avatar={database.avatar}
            resolveMedia={resolveMedia}
            onSaveMedia={(file) => storageManager.saveMedia('goal_assets', file.name, file)}
            onUpdateAvatar={handleUpdateAvatar}
            onClose={() => setAvatarOpen(false)}
          />
        )}

        {storageOpen && (
          <StorageSettingsModal
            status={storageStatus}
            database={database}
            initialGoogleClientId={storageManager.googleDrive.getClientId()}
            onConnectLocalFolder={handleConnectLocalFolder}
            onConnectGoogleDrive={handleConnectGoogleDrive}
            onDisconnectToSandbox={handleDisconnectToSandbox}
            onClearSampleData={handleClearSampleData}
            onRestoreSampleData={handleRestoreSampleData}
            onClose={() => setStorageOpen(false)}
          />
        )}

        {aiSettingsOpen && (
          <AISettingsModal
            initialConfig={aiConfig}
            onSave={(cfg) => setAiConfig(cfg)}
            onClose={() => setAiSettingsOpen(false)}
          />
        )}

        {filmModal.open && (
          <FilmRollModal
            roll={editingRoll}
            resolveMedia={resolveMedia}
            onSaveMedia={(rollId, file) => storageManager.saveMedia(`film_rolls/${rollId}`, file.name, file)}
            onCreateRoll={handleCreateRoll}
            onUpdateRoll={handleUpdateRoll}
            onDeleteRoll={handleDeleteRoll}
            onClose={() => setFilmModal({ open: false, rollId: null })}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
