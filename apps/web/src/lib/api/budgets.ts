import type { Budget } from '@zubbi/types';
import { UpsertBudgetRequest } from '@zubbi/types';
import type { z } from 'zod';
import { api } from './client';

export type UpsertBudgetInput = z.infer<typeof UpsertBudgetRequest>;

export function listBudgets(month?: string): Promise<Budget[]> {
  return api(`/budgets${month ? `?month=${month}` : ''}`);
}

export function upsertBudget(req: UpsertBudgetInput): Promise<Budget> {
  return api('/budgets', { method: 'POST', body: req });
}

export function deleteBudget(category: string, month: string): Promise<void> {
  return api(`/budgets/${category}/${month}`, { method: 'DELETE' });
}
