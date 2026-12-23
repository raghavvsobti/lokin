import { AppState } from 'react-native';

import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { now } from '@/lib/time';

import { useToday } from './store';

/** Name today and the coming days from the calendar: a fast, a day off, a public holiday where you are. */
export function nameTheDays(): void {
  useToday.getState().autoName((d) => stat('calendar.dayKind', d, now())?.mode ?? null);
}

export async function bootToday(): Promise<void> {
  await registry.whenHydrated(['today', 'calendar'], 4000);
  nameTheDays();
  registry.get('calendar')?.subscribe(nameTheDays);
  AppState.addEventListener('change', (s) => { if (s === 'active') nameTheDays(); });
}

if (typeof jest === 'undefined') void bootToday();
