import { MODE_CHIP } from '@/features/today/modeText';
import type { Mode } from '@/features/habits/types';
import type { PlanRow } from '@/features/habits/dayPlan';
import type { DayKind } from '@/features/calendar/selectors';
import type { StoreName } from '@/lib/store';
import { registry } from '@/lib/registry';
import { atMin, dayKey, type Day, type Ms } from '@/lib/time';

import { read } from './stat';

/** What kind of day it is, and why. `have` is what the fast allows. */
export type DayNow = { kind: Mode; why: string | null; have: 'Fruit' | 'Water' | 'No water' | null; festivals: string[] };

/** The mode is the person's word. The calendar only says why, when the two agree. */
export function dayNow(day: Day, at: Ms = atMin(day, 12 * 60)): DayNow {
  const modes = (registry.get('today' as StoreName)?.snapshot() as { modeDays?: Record<string, Mode> } | undefined)?.modeDays ?? {};
  const kind = modes[day] ?? 'Normal';
  const known = read('calendar.dayKind', day as never, at) as DayKind | null;
  const same = known?.mode === kind ? known : null;
  return { kind, why: same?.why ?? null, have: kind === 'Fasting' ? same?.have ?? null : null, festivals: (read('calendar.festivalsOn', day as never, at) as string[] | null) ?? [] };
}

export const planOf = (at: Ms): PlanRow[] => (read('habits.dayPlan', dayKey(at) as never, at) as PlanRow[] | null) ?? [];

const HAVE = { Fruit: 'fruit and water allowed', Water: 'water only', 'No water': 'no food and no water' } as const;

/** One line for the model: the kind of day and what it changes. */
export function dayLineFor(d: DayNow): string {
  const why = d.why ? `: ${d.why}` : '';
  const have = d.have ? ` (${HAVE[d.have]})` : '';
  const fest = d.festivals.filter((f) => f !== d.why);
  return `Kind of day: ${MODE_CHIP[d.kind]}${why}${have}.${fest.length ? ` Also today: ${fest.join(', ')}.` : ''}`;
}
