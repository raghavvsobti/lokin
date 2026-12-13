import type { Day } from '@/lib/time';

import type { HealthDay } from './healthMath';

/**
 * iPhone: no Health Connect, and react-native-health-connect has no iOS module, so this file
 * keeps it from ever loading. Same shape as health.ts. canHealth stays false, so the Recharge
 * card hides itself.
 * TODO(ios): read steps and sleep from HealthKit here, then flip canHealth to true.
 */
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
