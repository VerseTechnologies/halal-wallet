import type { HealthScore } from '@zubbi/types';
import { api } from './client';

export function getHealthScore(): Promise<HealthScore> {
  return api('/health/score');
}
