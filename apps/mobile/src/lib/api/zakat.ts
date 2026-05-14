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
  const res = await apiFetch<{ assets: ZakatAsset[] } | ZakatAsset[]>('/zakat/assets');
  return Array.isArray(res) ? res : res.assets;
}

/** Upsert an asset by `type`. Uses PUT to match the API. */
export async function upsertAsset(body: UpsertZakatAssetRequestT): Promise<ZakatAsset> {
  return apiFetch<ZakatAsset>('/zakat/assets', { method: 'PUT', body });
}

/** Mark Zakat paid for the current haul cycle. */
export async function markPaid(body: MarkZakatPaidRequestT): Promise<ZakatState> {
  return apiFetch<ZakatState>('/zakat/pay', { method: 'POST', body });
}
