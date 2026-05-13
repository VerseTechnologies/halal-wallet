import type { Profile } from '@zubbi/types';
import { api } from './client';

export function getProfile(): Promise<Profile> {
  return api('/profile');
}

export function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return api('/profile', { method: 'PATCH', body: patch });
}
