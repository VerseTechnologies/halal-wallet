import type { Budget } from '@zubbi/types';
import { apiFetch } from './client';

export async function listBudgets(month?: string): Promise<Budget[]> {
  const qs = month ? `?month=${month}` : '';
  return apiFetch<Budget[]>(`/budgets${qs}`);
}

/**
 * The API exposes a single PUT /budgets that upserts on (category, month).
 * There is no DELETE route — to "remove" a budget, set its limit to 0
 * or leave it untouched (it's tied to a month so it falls off naturally).
 */
export async function upsertBudget(body: {
  category: string;
  month: string;
  limitMillimes: number;
  rolloverEnabled?: boolean;
}): Promise<Budget> {
  return apiFetch<Budget>('/budgets', { method: 'PUT', body });
}
