import type { HealthScore } from '@zubbi/types';
import { apiFetch } from './client';

export async function getHealthScore(): Promise<HealthScore> {
  return apiFetch<HealthScore>('/health-score');
}
