import type { Day } from '@/lib/time';

import type { HealthDay } from './healthMath';

/** Web and tests: no Health Connect. The Android build reads it (health.native.ts). */
export const canHealth = false;
export type HealthState = 'ok' | 'denied' | 'missing' | 'update';

export async function connectHealth(): Promise<HealthState> {
  return 'missing';
}
export async function healthAllowed(): Promise<boolean> {
  return false;
}
export async function readHealth(_days: readonly Day[]): Promise<HealthDay[]> {
  return [];
}
export function openHealthApp(): void {}
