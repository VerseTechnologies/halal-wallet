import type { z } from 'zod';
import type {
  CreateTransactionRequest,
  Transaction,
  TransactionFilterQuery,
  Receipt,
} from '@zubbi/types';
import { ClassifyOverrideRequest } from '@zubbi/types';
import { apiFetch } from './client';

type ClassifyOverrideRequestT = z.infer<typeof ClassifyOverrideRequest>;

export interface PaginatedTransactions {
  items: Transaction[];
  nextCursor?: string;
}

export async function listTransactions(
  query: Partial<TransactionFilterQuery> = {},
): Promise<PaginatedTransactions> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) v.forEach((vv) => params.append(k, String(vv)));
    else params.set(k, String(v));
  }
  const qs = params.toString();
  return apiFetch<PaginatedTransactions>(`/transactions${qs ? `?${qs}` : ''}`);
}

export async function createTransaction(payload: CreateTransactionRequest): Promise<Transaction> {
  return apiFetch<Transaction>('/transactions', { method: 'POST', body: payload });
}

export async function overrideClassification(
  id: string,
  body: ClassifyOverrideRequestT,
): Promise<Transaction> {
  return apiFetch<Transaction>(`/transactions/${id}/classify-override`, {
    method: 'POST',
    body,
  });
}

/** Re-classify every (non-overridden) transaction. Returns count of rows updated. */
export async function reclassifyAll(): Promise<{ scanned: number; groups: number; updated: number }> {
  return apiFetch<{ scanned: number; groups: number; updated: number }>(
    '/transactions/reclassify-all',
    { method: 'POST' },
  );
}

export async function applyReceiptAsTransaction(
  receiptId: string,
  body: { accountId?: string | null } = {},
): Promise<Transaction> {
  return apiFetch<Transaction>(`/receipts/${receiptId}/apply-as-transaction`, {
    method: 'POST',
    body,
  });
}

export async function uploadReceipt(args: {
  uri: string;
  mimeType?: string;
  fileName?: string;
  signal?: AbortSignal;
}): Promise<Receipt> {
  const form = new FormData();
  // React Native FormData accepts a `{ uri, name, type }` shape
  form.append('file', {
    uri: args.uri,
    name: args.fileName ?? 'receipt.jpg',
    type: args.mimeType ?? 'image/jpeg',
  } as unknown as Blob);
  return apiFetch<Receipt>('/receipts', { method: 'POST', form, signal: args.signal });
}

export async function getReceipt(id: string, opts: { signal?: AbortSignal } = {}): Promise<Receipt> {
  return apiFetch<Receipt>(`/receipts/${id}`, { signal: opts.signal });
}
