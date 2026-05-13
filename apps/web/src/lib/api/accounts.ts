import type { Account } from '@zubbi/types';
import { CreateAccountRequest } from '@zubbi/types';
import type { z } from 'zod';
import { api } from './client';

export type CreateAccountInput = z.infer<typeof CreateAccountRequest>;

export function listAccounts(): Promise<Account[]> {
  return api('/accounts');
}

export function createAccount(req: CreateAccountInput): Promise<Account> {
  return api('/accounts', { method: 'POST', body: req });
}

export function deleteAccount(id: string): Promise<void> {
  return api(`/accounts/${id}`, { method: 'DELETE' });
}
