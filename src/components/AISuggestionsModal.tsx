import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { GitMerge, Plus, Sparkles, X } from 'lucide-react';
import { GoalNode, LifeRecord, SuggestedGoal } from '../core/types';
import { RankedGoal } from '../core/timelineMath';
import { suggestGoalsWithAI, suggestOrphanMergeWithAI } from '../services/aiClient';

interface AISuggestionsModalProps {
  mode: 'suggest' | 'merge-orphan';
  orphanGoal?: RankedGoal | null;
  purpose: GoalNode | null;
  goals: RankedGoal[];
  lifeRecords: LifeRecord[];
  onAdoptGoal: (suggestion: SuggestedGoal, parentId: string) => void;
  onMergeOrphan: (orphanId: string, targetGoalId: string, extraMilestones: string[]) => void;
  onClose: () => void;
}

export const AISuggestionsModal: React.FC<AISuggestionsModalProps> = ({
  mode,
  orphanGoal,
  purpose,
  goals,
  lifeRecords,
  onAdoptGoal,
  onMergeOrphan,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestedGoal[]>([]);
  const [parentSelections, setParentSelections] = useState<Record<number, string>>({});
  const [mergePlan, setMergePlan] = useState<{
    recommendedTargetId: string;
    explanation: string;
    bridgingMilestones: string[];
  } | null>(null);

  const runSuggestions = async () => {
    if (!purpose) {
      setError('Create a Rank 1 Purpose goal first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await suggestGoalsWithAI({
        lifeRecords,
        purpose,
        existingGoals: goals,
        count: 4,
      });
      setSuggestions(result);
      const defaults: Record<number, string> = {};
      result.forEach((s, i) => {
        const match = goals.find((g) => g.id === s.suggestedParentId);
        defaults[i] = match ? match.id : purpose.id;
      });
      setParentSelections(defaults);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate suggestions.');
    } finally {
      setLoading(false);
    }
  };

  const runOrphanMerge = async () => {
    if (!orphanGoal || !purpose) return;
    setLoading(true);
    setError(null);
    try {
      const plan = await suggestOrphanMergeWithAI({
        orphanGoal,
        purpose,
        existingGoals: goals,
      });
      setMergePlan(plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze merge path.');
    } finally {
      setLoading(false);
    }
  };

  const mergeTargets = goals.filter((g) => !orphanGoal || g.id !== orphanGoal.id);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'merge-orphan' ? 'Merge Branch' : 'AI Short-Term Goal Suggestions'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[86vh] bg-[#130f0c] border border-[#d96226]/30 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f4f1ea]">
              {mode === 'merge-orphan' ? 'Reconnect Unmerged Branch' : 'AI Short-Term Goal Suggestions'}
            </h2>
            <p className="text-xs text-[#9a948a] mt-0.5">
              {mode === 'merge-orphan'
                ? `Bring "${orphanGoal?.title}" back toward your Purpose.`
                : 'Curated steps bridging your Life Archive into your Sacred Timeline.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-[#261614] border border-[#d97757]/50 text-xs text-[#f0b4a2]">
              {error}
            </div>
          )}

          {mode === 'suggest' ? (
            <>
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-[#16151a] border border-white/[0.07]">
                <div className="text-xs text-[#c7c1b6]">
                  Analyzing <strong className="text-[#f4f1ea]">{lifeRecords.length}</strong> life records toward{' '}
                  <strong className="text-[#f2c15a]">{purpose?.title || 'your Purpose'}</strong>.
                </div>
                <button
                  type="button"
                  onClick={runSuggestions}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer shrink-0 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {loading ? 'Generating…' : suggestions.length ? 'Refresh Ideas' : 'Generate Suggestions'}
                </button>
              </div>

              <div className="space-y-3">
                {suggestions.map((s, idx) => (
                  <div
                    key={`${s.title}-${idx}`}
                    className="p-4 rounded-xl bg-[#16151a] border border-white/[0.08] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-mono text-[#9a948a] tabular-nums">
                          Target {s.targetDate}
                        </div>
                        <h3 className="text-sm font-semibold text-[#f4f1ea]">{s.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAdoptGoal(s, parentSelections[idx] || purpose?.id || '');
                          setSuggestions((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                    <p className="text-xs text-[#d6d1c8] leading-relaxed">{s.description}</p>
                    <p className="text-xs text-[#9a948a]">{s.rationale}</p>
                    {s.milestones?.length > 0 && (
                      <div className="text-[11px] text-[#a8a196]">
                        Micro-steps: {s.milestones.join(' · ')}
                      </div>
                    )}
                    <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                      <label className="text-[11px] text-[#9a948a]">Attach under:</label>
                      <select
                        value={parentSelections[idx] || purpose?.id || ''}
                        onChange={(e) =>
                          setParentSelections((prev) => ({ ...prev, [idx]: e.target.value }))
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-md bg-[#1f1e25] border border-white/[0.1] text-xs text-[#f4f1ea]"
                      >
                        {goals.map((g) => (
                          <option key={g.id} value={g.id}>
                            Rank {g.rank} · {g.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            orphanGoal && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#181412] border border-[#d97757]/40 space-y-2">
                  <div className="text-xs font-mono text-[#d97757]">Currently unmerged</div>
                  <div className="text-base font-semibold text-[#f4f1ea]">{orphanGoal.title}</div>
                  <p className="text-xs text-[#c7c1b6]">{orphanGoal.description}</p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={runOrphanMerge}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {loading ? 'Analyzing Path…' : 'Ask Gemini for Best Merge'}
                  </button>
                </div>

                {mergePlan && (
                  <div className="p-4 rounded-xl bg-[#16151a] border border-[#e5a93c]/40 space-y-3">
                    <div className="text-xs font-mono text-[#e5a93c]">Recommended Merge Target</div>
                    <div className="text-sm font-semibold text-[#f4f1ea]">
                      {goals.find((g) => g.id === mergePlan.recommendedTargetId)?.title || purpose?.title}
                    </div>
                    <p className="text-xs text-[#d6d1c8] leading-relaxed">{mergePlan.explanation}</p>
                    {mergePlan.bridgingMilestones?.length > 0 && (
                      <div className="text-xs text-[#9a948a]">
                        Bridging steps: {mergePlan.bridgingMilestones.join(' · ')}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onMergeOrphan(
                          orphanGoal.id,
                          goals.some((g) => g.id === mergePlan.recommendedTargetId)
                            ? mergePlan.recommendedTargetId
                            : purpose?.id || mergeTargets[0]?.id,
                          mergePlan.bridgingMilestones || []
                        )
                      }
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#e5a93c] text-[#0b0b0d] hover:bg-[#f2c15a] cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      Apply Recommended Merge
                    </button>
                  </div>
                )}

                <div className="pt-4 border-t border-white/[0.08] space-y-2">
                  <div className="text-xs text-[#9a948a]">Or merge manually into any branch:</div>
                  <div className="grid grid-cols-1 gap-2">
                    {mergeTargets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onMergeOrphan(orphanGoal.id, t.id, [])}
                        className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#16151a] border border-white/[0.08] hover:border-[#e5a93c] text-left cursor-pointer"
                      >
                        <span className="text-xs text-[#f4f1ea]">
                          Rank {t.rank} · {t.title}
                        </span>
                        <GitMerge className="w-3.5 h-3.5 text-[#e5a93c]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
