import type { Account } from '@zubbi/types';
import { apiFetch } from './client';

export async function listAccounts(): Promise<Account[]> {
  return apiFetch<Account[]>('/accounts');
}

export async function createAccount(body: {
  name: string;
  source?: 'manual' | 'ocr' | 'bank_link';
  bankName?: string | null;
  openingBalanceMillimes?: number;
}): Promise<Account> {
  return apiFetch<Account>('/accounts', { method: 'POST', body });
}

export async function deleteAccount(id: string): Promise<void> {
  await apiFetch(`/accounts/${id}`, { method: 'DELETE' });
}
