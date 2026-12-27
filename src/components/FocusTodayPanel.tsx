import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Check, Target, X } from 'lucide-react';
import { GoalNode } from '../core/types';
import { isGoalMarkedComplete } from '../core/timelineMath';

interface FocusTodayPanelProps {
  goals: GoalNode[];
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onSelectGoal: (goalId: string) => void;
  onClose: () => void;
}

export const FocusTodayPanel: React.FC<FocusTodayPanelProps> = ({
  goals,
  onToggleMilestone,
  onSelectGoal,
  onClose,
}) => {
  const nextSteps = useMemo(() => {
    const active = goals
      .filter((g) => !g.isPurpose && !isGoalMarkedComplete(g))
      .sort((a, b) => (a.targetDate || '9999-12-31').localeCompare(b.targetDate || '9999-12-31'));

    const rows: { goalId: string; goalTitle: string; targetDate: string; msId: string; msTitle: string }[] = [];
    for (const g of active) {
      for (const m of g.milestones) {
        if (!m.completed) {
          rows.push({
            goalId: g.id,
            goalTitle: g.title,
            targetDate: g.targetDate || 'TBD',
            msId: m.id,
            msTitle: m.title,
          });
        }
        if (rows.length >= 6) return rows;
      }
    }
    return rows;
  }, [goals]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.98 }}
      className="absolute right-6 md:right-10 top-20 z-30 w-80 max-w-[calc(100vw-2rem)] bg-[#130f0c]/96 backdrop-blur-md border border-[#f2b949]/35 rounded-2xl shadow-2xl overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-[#f2b949]" />
          <span className="text-xs font-semibold text-[#f4f1ea]">Focus Today</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Focus Today"
          className="p-1 text-[#9a948a] hover:text-[#f4f1ea] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 space-y-2 max-h-80 overflow-y-auto">
        {nextSteps.length === 0 ? (
          <div className="py-5 text-center text-xs text-[#7cf0b4]">
            All active milestones are cleared!
          </div>
        ) : (
          nextSteps.map((item) => (
            <div
              key={`${item.goalId}-${item.msId}`}
              className="p-2.5 rounded-xl bg-[#181511] border border-white/[0.07] hover:border-[#f2b949]/40 transition-colors flex items-start gap-2.5"
            >
              <button
                type="button"
                onClick={() => onToggleMilestone(item.goalId, item.msId)}
                aria-label={`Complete milestone: ${item.msTitle}`}
                className="mt-0.5 w-4 h-4 rounded border border-white/30 hover:border-[#3ed486] hover:bg-[#3ed486]/20 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Check className="w-2.5 h-2.5 text-transparent hover:text-[#7cf0b4]" />
              </button>
              <button
                type="button"
                onClick={() => onSelectGoal(item.goalId)}
                className="flex-1 text-left min-w-0 cursor-pointer"
              >
                <div className="text-xs font-medium text-[#f4f1ea] leading-snug line-clamp-2">
                  {item.msTitle}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-[#a69987] truncate">
                  {item.targetDate} · {item.goalTitle}
                </div>
              </button>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
};
