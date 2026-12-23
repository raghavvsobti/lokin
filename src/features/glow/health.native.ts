import { Linking } from 'react-native';
import * as HC from 'react-native-health-connect';

import { addDays, atMin, type Day } from '@/lib/time';

import { sleepByDay, type HealthDay } from './healthMath';

export const canHealth = true;
export type HealthState = 'ok' | 'denied' | 'missing' | 'update';

const WANT = [{ accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'SleepSession' }] as const;

async function ready(): Promise<HealthState> {
  const status = await HC.getSdkStatus();
  if (status === HC.SdkAvailabilityStatus.SDK_UNAVAILABLE) return 'missing';
  if (status === HC.SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'update';
  return (await HC.initialize()) ? 'ok' : 'missing';
}

/** Ask once for steps and sleep. Read only: Betterish never writes to Health Connect. */
export async function connectHealth(): Promise<HealthState> {
  const r = await ready();
  if (r !== 'ok') return r;
  const got = await HC.requestPermission([...WANT]);
  return got.some((p) => p.accessType === 'read') ? 'ok' : 'denied';
}

export async function healthAllowed(): Promise<boolean> {
  try {
    if ((await ready()) !== 'ok') return false;
    return (await HC.getGrantedPermissions()).some((p) => p.accessType === 'read');
  } catch {
    return false;
  }
}

/** Steps per day and sleep per morning for the given days, read on the phone. */
export async function readHealth(days: readonly Day[]): Promise<HealthDay[]> {
  if (!days.length || (await ready()) !== 'ok') return [];
  const granted = new Set((await HC.getGrantedPermissions()).map((p) => p.recordType));
  const sorted = [...days].sort();
  const steps: Record<Day, number> = {};
  if (granted.has('Steps')) {
    for (const d of sorted) {
      const r = await HC.aggregateRecord({ recordType: 'Steps', timeRangeFilter: { operator: 'between', startTime: new Date(atMin(d, 0)).toISOString(), endTime: new Date(atMin(addDays(d, 1), 0)).toISOString() } });
      steps[d] = Math.round(r.COUNT_TOTAL ?? 0);
    }
  }
  let sleep: Record<Day, number> = {};
  if (granted.has('SleepSession')) {
    // From 6 pm the evening before the first day, so the first night is whole.
    const from = new Date(atMin(addDays(sorted[0]!, -1), 18 * 60)).toISOString();
    const to = new Date(atMin(addDays(sorted[sorted.length - 1]!, 1), 0)).toISOString();
    const { records } = await HC.readRecords('SleepSession', { timeRangeFilter: { operator: 'between', startTime: from, endTime: to } });
    sleep = sleepByDay(records.map((s) => ({ start: Date.parse(s.startTime), end: Date.parse(s.endTime) })));
  }
  return sorted.map((day) => ({ day, steps: granted.has('Steps') ? steps[day] ?? 0 : null, sleepMin: sleep[day] ?? null }));
}

export function openHealthApp(): void {
  try { HC.openHealthConnectSettings(); } catch { void Linking.openSettings(); }
}
