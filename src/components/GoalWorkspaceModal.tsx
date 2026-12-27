import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  GitBranch,
  GitMerge,
  Plus,
  Scissors,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  GoalNode,
  LifeRecord,
  SuggestedGoal,
  ThreePresetId,
} from '../core/types';
import { RankedGoal, createId, getDescendantGoalIds } from '../core/timelineMath';
import { ThreeModelBadge } from './ThreeModelBadge';
import { sendGoalChatMessage, suggestGoalsWithAI } from '../services/aiClient';
import { useResolvedMediaUrl } from '../hooks/useAppHooks';

const THREE_PRESETS: { id: ThreePresetId; label: string }[] = [
  { id: 'orbital-core', label: 'Orbital Core' },
  { id: 'brass-compass', label: 'Brass Compass' },
  { id: 'monolith-prism', label: 'Monolith Prism' },
  { id: 'vintage-camera', label: 'Film Camera' },
  { id: 'traveler-totem', label: 'Traveler Totem' },
];

interface GoalWorkspaceModalProps {
  goal: RankedGoal;
  allGoals: RankedGoal[];
  purpose: GoalNode | null;
  lifeRecords: LifeRecord[];
  resolveMedia: (key: string | undefined) => Promise<string | null>;
  onSaveMedia: (file: File) => Promise<string>;
  onClose: () => void;
  onUpdateGoal: (goalId: string, updater: (prev: GoalNode) => GoalNode) => void;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onAddChildGoal: (parentId: string, title: string, description: string, targetDate: string, milestones?: string[]) => void;
  onPruneBranch: (goalId: string, title: string) => void;
  onResetFuture: () => void;
  onSelectGoal: (goalId: string) => void;
  onRequestOrphanMerge: (goalId: string) => void;
}

export const GoalWorkspaceModal: React.FC<GoalWorkspaceModalProps> = ({
  goal,
  allGoals,
  purpose,
  lifeRecords,
  resolveMedia,
  onSaveMedia,
  onClose,
  onUpdateGoal,
  onToggleMilestone,
  onAddChildGoal,
  onPruneBranch,
  onResetFuture,
  onSelectGoal,
  onRequestOrphanMerge,
}) => {
  const [newMilestone, setNewMilestone] = useState('');
  const [childTitle, setChildTitle] = useState('');
  const [childDesc, setChildDesc] = useState('');
  const [childDate, setChildDate] = useState(goal.targetDate || '2027-12-01');
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [subSuggestions, setSubSuggestions] = useState<SuggestedGoal[] | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'branches'>('editor');

  const mediaUrl = useResolvedMediaUrl(goal.appearance.mediaKey, resolveMedia);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatScrollRef.current?.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [goal.chatHistory.length, chatLoading]);

  const childBranches = allGoals.filter((g) => g.parentId === goal.id);
  const descendantCount = getDescendantGoalIds(allGoals, goal.id).size;
  const mergeCandidates = allGoals.filter((g) => g.id !== goal.id);

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newMilestone.trim();
    if (!title) return;
    onUpdateGoal(goal.id, (prev) => ({
      ...prev,
      milestones: [...prev.milestones, { id: createId('ms'), title, completed: false }],
      updatedAt: new Date().toISOString(),
    }));
    setNewMilestone('');
  };

  const handleDeleteMilestone = (msId: string) => {
    onUpdateGoal(goal.id, (prev) => ({
      ...prev,
      milestones: prev.milestones.filter((m) => m.id !== msId),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleCreateChild = (e: React.FormEvent) => {
    e.preventDefault();
    const title = childTitle.trim();
    if (!title) return;
    onAddChildGoal(goal.id, title, childDesc.trim(), childDate);
    setChildTitle('');
    setChildDesc('');
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNotice('Saving image...');
    try {
      const key = await onSaveMedia(file);
      onUpdateGoal(goal.id, (prev) => ({
        ...prev,
        appearance: { ...prev.appearance, type: 'photo', mediaKey: key },
        updatedAt: new Date().toISOString(),
      }));
      setUploadNotice('Circular goal image updated.');
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : 'Failed to upload image.');
    }
    e.target.value = '';
  };

  const handleGlbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadNotice('Saving 3D model...');
    try {
      const key = await onSaveMedia(file);
      onUpdateGoal(goal.id, (prev) => ({
        ...prev,
        appearance: { ...prev.appearance, type: '3d-glb', mediaKey: key },
        updatedAt: new Date().toISOString(),
      }));
      setUploadNotice(`3D model "${file.name}" saved.`);
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : 'Failed to upload 3D model.');
    }
    e.target.value = '';
  };

  const sendChat = async (promptOverride?: string) => {
    const content = (promptOverride ?? chatInput).trim();
    if (!content || chatLoading) return;
    setChatError(null);
    const userMsg = {
      id: createId('msg'),
      role: 'user' as const,
      content,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...goal.chatHistory, userMsg];
    onUpdateGoal(goal.id, (prev) => ({
      ...prev,
      chatHistory: nextHistory,
      updatedAt: new Date().toISOString(),
    }));
    if (!promptOverride) setChatInput('');
    setChatLoading(true);
    try {
      const reply = await sendGoalChatMessage({
        goal,
        purpose,
        lifeRecords,
        siblingGoals: allGoals.filter((g) => g.id !== goal.id),
        messages: goal.chatHistory,
        userMessage: content,
      });
      onUpdateGoal(goal.id, (prev) => ({
        ...prev,
        chatHistory: [
          ...prev.chatHistory,
          {
            id: createId('msg'),
            role: 'assistant',
            content: reply,
            timestamp: new Date().toISOString(),
          },
        ],
        updatedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'AI request failed. Check AI Settings.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleSuggestSubBranches = async () => {
    if (!purpose) return;
    setSuggestLoading(true);
    setSuggestError(null);
    try {
      const suggestions = await suggestGoalsWithAI({
        lifeRecords,
        purpose,
        existingGoals: allGoals,
        focusGoal: goal,
        count: 3,
      });
      setSubSuggestions(suggestions);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'Could not fetch AI sub-branches.');
    } finally {
      setSuggestLoading(false);
    }
  };

  const completedCount = goal.milestones.filter((m) => m.completed).length;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Goal workspace: ${goal.title}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 md:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1320px] h-[90vh] bg-[#130f0c] border border-[#d96226]/30 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 md:px-8 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-full border border-[#e5a93c]/70 overflow-hidden bg-[#18171c] flex items-center justify-center shrink-0">
              {goal.appearance.type === 'photo' && mediaUrl ? (
                <img src={mediaUrl} alt={goal.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                <ThreeModelBadge
                  presetId={goal.appearance.presetId || 'orbital-core'}
                  glbUrl={goal.appearance.type === '3d-glb' ? mediaUrl : null}
                  accentColor={goal.appearance.accentColor || '#e5a93c'}
                  size={44}
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-mono tabular-nums text-[#a8a196]">
                {goal.isPurpose ? 'Rank 1 · The Purpose' : `Rank ${goal.rank}`}
                <span aria-hidden="true"> · </span>
                Target {goal.targetDate || 'TBD'}
                <span aria-hidden="true"> · </span>
                {completedCount}/{goal.milestones.length} steps complete
              </div>
              <h2 className="font-display text-xl md:text-2xl font-semibold text-[#f4f1ea] truncate">
                {goal.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {goal.isUnmerged && (
              <button
                type="button"
                onClick={() => onRequestOrphanMerge(goal.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#d97757] text-[#0b0b0d] hover:bg-[#e88c6f] transition-colors whitespace-nowrap cursor-pointer"
              >
                <GitMerge className="w-3.5 h-3.5" />
                Merge Branch
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close goal workspace"
              className="p-2 rounded-lg text-[#9a948a] hover:text-[#f4f1ea] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Split Workspace Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Details, Tiny Milestones, Appearance & Child Branches */}
          <div className="lg:col-span-7 overflow-y-auto px-6 md:px-8 py-6 border-b lg:border-b-0 lg:border-r border-white/[0.08] space-y-6">
            {/* Segmented Tab */}
            <div className="inline-flex items-center gap-1 p-1 bg-[#18171c] rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('editor')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'editor' ? 'bg-[#2a2730] text-[#f4f1ea]' : 'text-[#9a948a] hover:text-[#f4f1ea]'
                }`}
              >
                Goal Details & Steps
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('branches')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  activeTab === 'branches' ? 'bg-[#2a2730] text-[#f4f1ea]' : 'text-[#9a948a] hover:text-[#f4f1ea]'
                }`}
              >
                Expand & Child Branches ({childBranches.length})
              </button>
            </div>

            {activeTab === 'editor' ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[#9a948a] mb-1.5" htmlFor="goal-title-input">
                      Goal Title
                    </label>
                    <input
                      id="goal-title-input"
                      type="text"
                      value={goal.title}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, (prev) => ({
                          ...prev,
                          title: e.target.value,
                          updatedAt: new Date().toISOString(),
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9a948a] mb-1.5" htmlFor="goal-date-input">
                      Target Date
                    </label>
                    <input
                      id="goal-date-input"
                      type="date"
                      value={goal.targetDate}
                      onChange={(e) =>
                        onUpdateGoal(goal.id, (prev) => ({
                          ...prev,
                          targetDate: e.target.value,
                          updatedAt: new Date().toISOString(),
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] font-mono tabular-nums focus:outline-none focus:border-[#e5a93c]"
                    />
                  </div>
                  {!goal.isPurpose && (
                    <div>
                      <label className="block text-xs text-[#9a948a] mb-1.5" htmlFor="goal-merge-select">
                        Converges / Merges Into
                      </label>
                      <select
                        id="goal-merge-select"
                        value={goal.mergeTargetId || ''}
                        onChange={(e) =>
                          onUpdateGoal(goal.id, (prev) => ({
                            ...prev,
                            mergeTargetId: e.target.value || null,
                            isOrphan: !e.target.value,
                            updatedAt: new Date().toISOString(),
                          }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
                      >
                        <option value="">Unmerged (Orphan branch)</option>
                        {mergeCandidates.map((cand) => (
                          <option key={cand.id} value={cand.id}>
                            Rank {cand.rank} · {cand.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-[#9a948a] mb-1.5" htmlFor="goal-desc-input">
                    Strategic Description
                  </label>
                  <textarea
                    id="goal-desc-input"
                    rows={2}
                    value={goal.description}
                    onChange={(e) =>
                      onUpdateGoal(goal.id, (prev) => ({
                        ...prev,
                        description: e.target.value,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c] resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#9a948a] mb-1.5" htmlFor="goal-notes-input">
                    Working Notes & Decisions
                  </label>
                  <textarea
                    id="goal-notes-input"
                    rows={3}
                    value={goal.notes}
                    onChange={(e) =>
                      onUpdateGoal(goal.id, (prev) => ({
                        ...prev,
                        notes: e.target.value,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    placeholder="Capture assumptions, constraints, contacts, or key trade-offs..."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
                  />
                </div>

                {/* Tiny Unlockable Milestones */}
                <div className="pt-4 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#f4f1ea]">Tiny Unlockable Milestones</h3>
                      <p className="text-xs text-[#8f897e]">
                        Checking off a step celebrates with your avatar and tightens branches toward your Purpose.
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#e5a93c]">
                      {completedCount} / {goal.milestones.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {goal.milestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg bg-[#16151a] border border-white/[0.06] hover:border-white/[0.14] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleMilestone(goal.id, ms.id)}
                          aria-label={`${ms.completed ? 'Mark incomplete' : 'Unlock milestone'}: ${ms.title}`}
                          aria-pressed={ms.completed}
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            ms.completed
                              ? 'bg-[#e5a93c] text-[#0b0b0d]'
                              : 'border border-white/25 hover:border-[#e5a93c]'
                          }`}
                        >
                          {ms.completed && <Check className="w-3.5 h-3.5 stroke-[2.6]" />}
                        </button>
                        <span
                          className={`flex-1 text-sm ${
                            ms.completed ? 'line-through text-[#8a847a]' : 'text-[#eae6de]'
                          }`}
                        >
                          {ms.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteMilestone(ms.id)}
                          aria-label={`Remove milestone: ${ms.title}`}
                          className="text-[#6e685f] hover:text-[#d97757] transition-colors cursor-pointer p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {goal.milestones.length === 0 && (
                      <p className="text-xs text-[#7e786e] py-2">No micro-steps yet. Add your first tiny unlock below.</p>
                    )}
                  </div>

                  <form onSubmit={handleAddMilestone} className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={newMilestone}
                      onChange={(e) => setNewMilestone(e.target.value)}
                      placeholder="Add a small, concrete milestone..."
                      className="flex-1 px-3.5 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
                    />
                    <button
                      type="submit"
                      className="flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-semibold bg-[#25232b] text-[#f4f1ea] hover:bg-[#322f3a] transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Step
                    </button>
                  </form>
                </div>

                {/* Custom Node Appearance (Round Photo vs 3D Avatar/Model) */}
                <div className="pt-4 border-t border-white/[0.08] space-y-3">
                  <h3 className="text-sm font-semibold text-[#f4f1ea]">Timeline Node Appearance</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#18171c] border border-white/[0.1] hover:border-[#e5a93c] text-[#f4f1ea] cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5 text-[#e5a93c]" />
                      Upload Circular Photo
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
                    </label>
                    <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#18171c] border border-white/[0.1] hover:border-[#e5a93c] text-[#f4f1ea] cursor-pointer transition-colors">
                      <Upload className="w-3.5 h-3.5 text-[#e5a93c]" />
                      Upload 3D .glb/.gltf
                      <input type="file" accept=".glb,.gltf" onChange={handleGlbUpload} className="sr-only" />
                    </label>
                    <div className="flex items-center gap-1.5 ml-auto">
                      {['#e5a93c', '#f2c15a', '#d97757', '#6c9c8c', '#8ea8c3'].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            onUpdateGoal(goal.id, (prev) => ({
                              ...prev,
                              appearance: { ...prev.appearance, accentColor: hex },
                            }))
                          }
                          aria-label={`Set node accent color ${hex}`}
                          className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                            goal.appearance.accentColor === hex ? 'scale-125 ring-2 ring-white' : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {THREE_PRESETS.map((preset) => {
                      const active =
                        goal.appearance.type === '3d-preset' && goal.appearance.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            onUpdateGoal(goal.id, (prev) => ({
                              ...prev,
                              appearance: {
                                ...prev.appearance,
                                type: '3d-preset',
                                presetId: preset.id,
                              },
                              updatedAt: new Date().toISOString(),
                            }))
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#e5a93c] text-[#0b0b0d] font-semibold'
                              : 'bg-[#18171c] text-[#c7c1b6] hover:text-[#f4f1ea] border border-white/[0.08]'
                          }`}
                        >
                          3D · {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  {uploadNotice && <p className="text-xs text-[#e5a93c]">{uploadNotice}</p>}
                </div>

                {/* TVA Prune Action: Subgoal branch vs Rank 1 Purpose future reset */}
                {!goal.isPurpose ? (
                  <div className="pt-4 border-t border-[#d96226]/25 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#a69987]">
                      Pruning removes this branch
                      {descendantCount > 0 ? ` and ${descendantCount} nested sub-branch${descendantCount > 1 ? 'es' : ''}` : ''}.
                    </span>
                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#29130c] border border-[#ef7835]/55 text-[#ffbe94] hover:bg-[#d96226] hover:text-[#fff8ef] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        Prune Branch
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="px-2.5 py-1.5 text-xs rounded-md text-[#b8ab98] hover:text-[#f4ece0] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onPruneBranch(goal.id, goal.title);
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] cursor-pointer"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          Confirm Prune
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-4 border-t border-[#d96226]/30 space-y-3">
                    {!confirmDelete ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[#a69987]">
                          Reset only the future timeline from the Initial Point forward. Past life records stay 100% intact.
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#29130c] border border-[#ef7835]/60 text-[#ffbe94] hover:bg-[#d96226] hover:text-[#fff8ef] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Prune Purpose / Reset Future
                        </button>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl bg-[#24110b] border border-[#ef7835]/70 space-y-3">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-[#ef7835] mt-0.5 shrink-0" />
                          <div className="text-xs text-[#f6dfd1] leading-relaxed">
                            <strong>Reset Future Timeline?</strong> This will prune your Purpose and all{' '}
                            {Math.max(0, allGoals.length - 1)} future goal branch{allGoals.length - 1 === 1 ? '' : 'es'} from the Initial Point forward.
                            All <strong>{lifeRecords.length} past Life Archive records</strong> before the Initial Point will remain strictly preserved.
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="px-3 py-1.5 rounded-lg text-xs text-[#b8ab98] hover:text-[#f4ece0] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onResetFuture();
                            }}
                            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#d96226] text-[#fff8ef] hover:bg-[#ef7835] cursor-pointer"
                          >
                            <Scissors className="w-3.5 h-3.5" />
                            Confirm Reset Future
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* Expand Goal & Add Child Branches Tab */
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-[#f4f1ea]">
                    Add Child Branch (Rank {goal.rank + 1})
                  </h3>
                  <p className="text-xs text-[#8f897e] mt-0.5">
                    Every subgoal created here radiates out from "{goal.title}" and curves back in to consolidate it.
                  </p>
                  <form onSubmit={handleCreateChild} className="mt-4 space-y-3">
                    <input
                      type="text"
                      value={childTitle}
                      onChange={(e) => setChildTitle(e.target.value)}
                      placeholder="Subgoal title (e.g. Run structural timber load test)"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
                    />
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={childDesc}
                        onChange={(e) => setChildDesc(e.target.value)}
                        placeholder="Short objective or outcome..."
                        className="md:col-span-2 px-3.5 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
                      />
                      <input
                        type="date"
                        value={childDate}
                        onChange={(e) => setChildDate(e.target.value)}
                        className="px-3.5 py-2 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm font-mono tabular-nums text-[#f4f1ea] focus:outline-none focus:border-[#e5a93c]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] transition-colors cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      Create Sub-Branch
                    </button>
                  </form>
                </div>

                {/* Existing child branches */}
                <div className="pt-4 border-t border-white/[0.08]">
                  <h4 className="text-xs font-mono text-[#9a948a] mb-3">
                    Existing Sub-Branches ({childBranches.length})
                  </h4>
                  {childBranches.length === 0 ? (
                    <p className="text-xs text-[#7e786e]">
                      No nested sub-branches yet. Add one manually above or generate ideas below.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {childBranches.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => onSelectGoal(child.id)}
                          className="w-full text-left flex items-center justify-between px-4 py-3 rounded-lg bg-[#16151a] border border-white/[0.07] hover:border-[#e5a93c]/60 transition-colors cursor-pointer"
                        >
                          <div>
                            <div className="font-mono text-[10px] text-[#9a948a] tabular-nums">
                              Rank {child.rank} · {child.targetDate}
                            </div>
                            <div className="text-sm font-medium text-[#f4f1ea]">{child.title}</div>
                          </div>
                          <span className="font-mono text-xs tabular-nums text-[#e5a93c]">
                            {child.milestones.filter((m) => m.completed).length}/{child.milestones.length}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* AI Suggested Sub-Branches */}
                <div className="pt-4 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-[#f4f1ea]">AI Sub-Branch Ideas</h4>
                    <button
                      type="button"
                      onClick={handleSuggestSubBranches}
                      disabled={suggestLoading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#25232b] text-[#f2c15a] hover:bg-[#322f3a] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {suggestLoading ? 'Thinking...' : 'Suggest Sub-Branches'}
                    </button>
                  </div>
                  {suggestError && <p className="text-xs text-[#d97757] mb-2">{suggestError}</p>}
                  {subSuggestions && (
                    <div className="space-y-3">
                      {subSuggestions.map((s, idx) => (
                        <div
                          key={`${s.title}-${idx}`}
                          className="p-4 rounded-xl bg-[#16151a] border border-white/[0.08] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-sm font-semibold text-[#f4f1ea]">{s.title}</div>
                              <div className="text-[11px] font-mono text-[#9a948a] tabular-nums">
                                Target {s.targetDate}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onAddChildGoal(goal.id, s.title, s.description, s.targetDate, s.milestones);
                                setSubSuggestions((prev) => (prev ? prev.filter((_, i) => i !== idx) : null));
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer shrink-0"
                            >
                              Add Branch
                            </button>
                          </div>
                          <p className="text-xs text-[#c7c1b6]">{s.description}</p>
                          <p className="text-[11px] text-[#8f897e]">{s.rationale}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Integrated AI Decision & Strategy Panel */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-[#0d0d10]">
            <div className="px-6 py-4 border-b border-white/[0.08] shrink-0">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#f4f1ea]">Decision & Strategy Advisor</h3>
                <span className="font-mono text-[10px] text-[#8f897e]">History saved</span>
              </div>
              <p className="text-xs text-[#8f897e] mt-0.5">
                Grounded in your Life Archive, Purpose, and this branch.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  'Weigh pros & cons of doing this now vs later',
                  'Give me a concrete 30-day execution plan',
                  'What hidden risk am I overlooking here?',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendChat(prompt)}
                    disabled={chatLoading}
                    className="px-2.5 py-1.5 rounded-md text-[11px] bg-[#18171c] text-[#c7c1b6] hover:text-[#f4f1ea] hover:bg-[#232129] border border-white/[0.07] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            <div ref={chatScrollRef} className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {goal.chatHistory.length === 0 && !chatLoading && (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm text-[#c7c1b6]">Ask anything about "{goal.title}"</p>
                  <p className="text-xs text-[#7e786e] max-w-xs mx-auto">
                    Explore strategic trade-offs, prioritize next milestones, or decide whether to split or merge this branch.
                  </p>
                </div>
              )}

              {goal.chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] px-4 py-3 rounded-xl text-xs md:text-[13px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#e5a93c]/18 border border-[#e5a93c]/35 text-[#f9e5b3]'
                        : 'bg-[#17161b] border border-white/[0.07] text-[#e5e0d6]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div className="text-xs text-[#9a948a] px-2">Analyzing your timeline context…</div>
              )}
              {chatError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-[#261614] border border-[#d97757]/50 text-xs text-[#f0b4a2]">
                  {chatError}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChat();
              }}
              className="px-6 py-4 border-t border-white/[0.08] flex gap-2 shrink-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a strategic question about this goal..."
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#17161b] border border-white/[0.1] text-sm text-[#f4f1ea] placeholder:text-[#66615a] focus:outline-none focus:border-[#e5a93c]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                aria-label="Send message to advisor"
                className="px-4 py-2.5 rounded-lg bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] transition-colors disabled:opacity-40 cursor-pointer shrink-0 flex items-center justify-center"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
