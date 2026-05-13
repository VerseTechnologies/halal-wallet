import type { Budget } from '@zubbi/types';
import { apiFetch } from './client';

export async function listBudgets(month?: string): Promise<Budget[]> {
  const qs = month ? `?month=${month}` : '';
  return apiFetch<Budget[]>(`/budgets${qs}`);
}

export async function upsertBudget(body: {
  category: string;
  month: string;
  limitMillimes: number;
  rolloverEnabled?: boolean;
}): Promise<Budget> {
  return apiFetch<Budget>('/budgets', { method: 'POST', body });
}

export async function deleteBudget(category: string, month: string): Promise<void> {
  await apiFetch(`/budgets/${month}/${category}`, { method: 'DELETE' });
}
