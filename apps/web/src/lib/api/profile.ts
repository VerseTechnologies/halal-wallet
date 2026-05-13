import type { Profile } from '@zubbi/types';
import { api } from './client';

export function getProfile(): Promise<{ profile: Profile }> {
  return api('/me');
}

export function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return api('/me/profile', { method: 'PATCH', body: patch });
}
