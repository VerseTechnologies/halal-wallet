import type { ZakatAsset, ZakatState } from '@zubbi/types';
import { MarkZakatPaidRequest, UpsertZakatAssetRequest } from '@zubbi/types';
import type { z } from 'zod';
import { api } from './client';

export type UpsertZakatAssetInput = z.infer<typeof UpsertZakatAssetRequest>;
export type MarkZakatPaidInput = z.infer<typeof MarkZakatPaidRequest>;

export function getZakatState(): Promise<ZakatState> {
  return api('/zakat/state');
}

export function listAssets(): Promise<ZakatAsset[]> {
  return api('/zakat/assets');
}

export function upsertAsset(req: UpsertZakatAssetInput): Promise<ZakatAsset> {
  return api('/zakat/assets', { method: 'PATCH', body: req });
}

export function payZakat(req: MarkZakatPaidInput): Promise<{ ok: true }> {
  return api('/zakat/pay', { method: 'POST', body: req });
}

export function listZakatHistory(): Promise<
  { id: string; amountMillimes: number; paidAt: string; recipientNote: string | null }[]
> {
  return api('/zakat/history');
}
