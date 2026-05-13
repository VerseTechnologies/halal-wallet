import type {
  CreateTransactionRequest,
  HalalStatus,
  Receipt,
  Transaction,
  TransactionFilterQuery,
} from '@zubbi/types';
import { UpdateTransactionRequest } from '@zubbi/types';
import type { z } from 'zod';
import { api } from './client';

export type UpdateTransactionInput = z.infer<typeof UpdateTransactionRequest>;

export interface TransactionPage {
  items: Transaction[];
  nextCursor: string | null;
}

export function listTransactions(
  filters: Partial<TransactionFilterQuery> = {},
): Promise<TransactionPage> {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.type) params.set('type', filters.type);
  if (filters.accountId) params.set('accountId', filters.accountId);
  if (typeof filters.limit === 'number') params.set('limit', String(filters.limit));
  if (filters.cursor) params.set('cursor', filters.cursor);
  if (typeof filters.minMillimes === 'number')
    params.set('minMillimes', String(filters.minMillimes));
  if (typeof filters.maxMillimes === 'number')
    params.set('maxMillimes', String(filters.maxMillimes));
  filters.category?.forEach((c) => params.append('category', c));
  filters.halalStatus?.forEach((s) => params.append('halalStatus', s));
  const qs = params.toString();
  return api(`/transactions${qs ? `?${qs}` : ''}`);
}

export function createTransaction(req: CreateTransactionRequest): Promise<Transaction> {
  return api('/transactions', { method: 'POST', body: req });
}

export function updateTransaction(
  id: string,
  patch: UpdateTransactionInput,
): Promise<Transaction> {
  return api(`/transactions/${id}`, { method: 'PATCH', body: patch });
}

export function deleteTransaction(id: string): Promise<void> {
  return api(`/transactions/${id}`, { method: 'DELETE' });
}

export function overrideClassification(
  id: string,
  status: HalalStatus,
  reason?: string,
): Promise<Transaction> {
  return api(`/transactions/${id}/classify-override`, {
    method: 'POST',
    body: { status, reason },
  });
}

export function reclassifyAll(): Promise<{ updated: number }> {
  return api('/transactions/reclassify-all', { method: 'POST' });
}

export function uploadReceipt(file: File): Promise<Receipt> {
  const fd = new FormData();
  fd.append('file', file);
  return api('/receipts', { method: 'POST', form: fd });
}

export function getReceipt(id: string): Promise<Receipt> {
  return api(`/receipts/${id}`);
}
