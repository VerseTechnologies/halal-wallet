import type { GoalContribution, SavingsGoal } from '@zubbi/types';
import { CreateGoalRequest } from '@zubbi/types';
import type { z } from 'zod';
import { api } from './client';

export type CreateGoalInput = z.infer<typeof CreateGoalRequest>;

export function listGoals(): Promise<SavingsGoal[]> {
  return api('/goals');
}

export function getGoal(id: string): Promise<SavingsGoal> {
  return api(`/goals/${id}`);
}

export function createGoal(req: CreateGoalInput): Promise<SavingsGoal> {
  return api('/goals', { method: 'POST', body: req });
}

export function updateGoal(id: string, patch: Partial<CreateGoalInput>): Promise<SavingsGoal> {
  return api(`/goals/${id}`, { method: 'PATCH', body: patch });
}

export function deleteGoal(id: string): Promise<void> {
  return api(`/goals/${id}`, { method: 'DELETE' });
}

export function addContribution(
  goalId: string,
  amountMillimes: number,
  source: 'manual' | 'round_up' | 'rollover' = 'manual',
): Promise<GoalContribution> {
  return api(`/goals/${goalId}/contributions`, {
    method: 'POST',
    body: { amountMillimes, source },
  });
}

export function listContributions(goalId: string): Promise<GoalContribution[]> {
  return api(`/goals/${goalId}/contributions`);
}

export function deleteContribution(goalId: string, contributionId: string): Promise<void> {
  return api(`/goals/${goalId}/contributions/${contributionId}`, { method: 'DELETE' });
}
