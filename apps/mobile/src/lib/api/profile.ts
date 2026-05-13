import type { Profile } from '@zubbi/types';
import { apiFetch } from './client';

export async function getProfile(): Promise<Profile> {
  return apiFetch<Profile>('/profile');
}

export async function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return apiFetch<Profile>('/profile', { method: 'PATCH', body: patch });
}
