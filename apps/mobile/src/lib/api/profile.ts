import type { Profile } from '@zubbi/types';
import { apiFetch } from './client';
import type { MeResponse } from './auth';

/** GET /me returns `{ user, profile }`. We surface the profile slice here. */
export async function getProfile(): Promise<Profile> {
  const me = await apiFetch<MeResponse>('/me');
  return me.profile;
}

export async function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return apiFetch<Profile>('/me/profile', { method: 'PATCH', body: patch });
}
