import type { z } from 'zod';
import type { ZakatAsset, ZakatState } from '@zubbi/types';
import { MarkZakatPaidRequest, UpsertZakatAssetRequest } from '@zubbi/types';
import { apiFetch } from './client';

type UpsertZakatAssetRequestT = z.infer<typeof UpsertZakatAssetRequest>;
type MarkZakatPaidRequestT = z.infer<typeof MarkZakatPaidRequest>;

export async function getZakatState(): Promise<ZakatState> {
  return apiFetch<ZakatState>('/zakat/state');
}

export async function listAssets(): Promise<ZakatAsset[]> {
  return apiFetch<ZakatAsset[]>('/zakat/assets');
}

export async function upsertAsset(body: UpsertZakatAssetRequestT): Promise<ZakatAsset> {
  return apiFetch<ZakatAsset>('/zakat/assets', { method: 'POST', body });
}

export async function markPaid(body: MarkZakatPaidRequestT): Promise<ZakatState> {
  return apiFetch<ZakatState>('/zakat/payments', { method: 'POST', body });
}

export async function setNisabDate(nisabReachedAt: string): Promise<ZakatState> {
  return apiFetch<ZakatState>('/zakat/nisab-date', {
    method: 'POST',
    body: { nisabReachedAt },
  });
}
