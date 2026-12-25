import { GoalChatMessage, GoalNode, LifeRecord, SuggestedGoal } from '../core/types';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function parseLifeTextWithAI(text: string): Promise<Omit<LifeRecord, 'id'>[]> {
  const res = await postJson<{ records: Omit<LifeRecord, 'id'>[] }>('/api/ai/parse-life-text', { text });
  return res.records;
}

export async function suggestGoalsWithAI(params: {
  lifeRecords: LifeRecord[];
  purpose: GoalNode;
  existingGoals: GoalNode[];
  focusGoal?: GoalNode | null;
  count?: number;
}): Promise<SuggestedGoal[]> {
  const res = await postJson<{ suggestions: SuggestedGoal[] }>('/api/ai/suggest-goals', params);
  return res.suggestions;
}

export async function suggestOrphanMergeWithAI(params: {
  orphanGoal: GoalNode;
  purpose: GoalNode;
  existingGoals: GoalNode[];
}): Promise<{
  recommendedTargetId: string;
  explanation: string;
  bridgingMilestones: string[];
}> {
  return postJson('/api/ai/merge-orphan', params);
}

export async function sendGoalChatMessage(params: {
  goal: GoalNode;
  purpose: GoalNode | null;
  lifeRecords: LifeRecord[];
  siblingGoals: GoalNode[];
  messages: GoalChatMessage[];
  userMessage: string;
}): Promise<string> {
  const res = await postJson<{ reply: string }>('/api/ai/goal-chat', params);
  return res.reply;
}
