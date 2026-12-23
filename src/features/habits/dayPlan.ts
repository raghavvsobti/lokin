import type { Day, Min } from '@/lib/time';

import { endOf } from './span';
import { isDone, isOptional, isPaused, isSkipped, scheduledOn, type Hist } from './streak';
import type { Habit, Mode, Modes } from './types';

/** What a kind of day asks of a habit. */
export const NEEDS = ['Must', 'Optional', 'Off'] as const;
export type Need = (typeof NEEDS)[number];

export type PlanRow = { id: string; name: string; time: Min; end: Min; need: Need; /** Why it is off. */ why?: 'paused' | 'skipped' | 'weekday'; done: boolean; about?: string };

export const needIn = (h: Pick<Habit, 'pauseIn' | 'easyIn'>, m: Mode): Need => (m !== 'Normal' && h.pauseIn.includes(m) ? 'Off' : (h.easyIn ?? []).includes(m) ? 'Optional' : 'Must');

/** The two lists after setting one habit for one kind of day. A normal day has no Off: that is what weekdays are for. */
export function withNeed(h: Pick<Habit, 'pauseIn' | 'easyIn'>, m: Mode, need: Need): { pauseIn: Mode[]; easyIn: Mode[] } {
  const less = (l: readonly Mode[]) => l.filter((x) => x !== m);
  return {
    pauseIn: need === 'Off' && m !== 'Normal' ? [...less(h.pauseIn), m] : less(h.pauseIn),
    easyIn: need === 'Optional' ? [...less(h.easyIn ?? []), m] : less(h.easyIn ?? []),
  };
}

export function planRows(d: Hist, k: Day, modes: Modes): PlanRow[] {
  return d.habits.filter((h) => h.deletedAt === null && h.archivedAt === null).sort((a, b) => a.time - b.time || a.order - b.order).map((h) => {
    const why = isPaused(h, k, modes) ? 'paused' as const : isSkipped(d, h.id, k) ? 'skipped' as const : !scheduledOn(h, k, modes) ? 'weekday' as const : undefined;
    return {
      id: h.id, name: h.name, time: h.time, end: endOf(h), done: isDone(d, h.id, k),
      need: why ? 'Off' as const : isOptional(h, k, modes) ? 'Optional' as const : 'Must' as const, ...(why ? { why } : null), ...(h.about?.trim() ? { about: h.about.trim() } : null),
    };
  });
}
