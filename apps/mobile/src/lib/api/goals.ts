import type { z } from 'zod';
import type { SavingsGoal } from '@zubbi/types';
import { CreateGoalRequest, AddContributionRequest } from '@zubbi/types';
import { apiFetch } from './client';

type CreateGoalRequestT = z.infer<typeof CreateGoalRequest>;
type AddContributionRequestT = z.infer<typeof AddContributionRequest>;

export async function listGoals(): Promise<SavingsGoal[]> {
  return apiFetch<SavingsGoal[]>('/goals');
}

export async function getGoal(id: string): Promise<SavingsGoal> {
  return apiFetch<SavingsGoal>(`/goals/${id}`);
}

export async function createGoal(payload: CreateGoalRequestT): Promise<SavingsGoal> {
  return apiFetch<SavingsGoal>('/goals', { method: 'POST', body: payload });
}

export async function addContribution(
  goalId: string,
  body: AddContributionRequestT,
): Promise<SavingsGoal> {
  return apiFetch<SavingsGoal>(`/goals/${goalId}/contributions`, { method: 'POST', body });
}
