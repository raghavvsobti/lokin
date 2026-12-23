import { addDays, type Day } from '@/lib/time';

import { dayInfo, firstDay, type Hist } from './streak';
import type { Habit, Modes } from './types';

export type PastStop = { id: string; name: string; time: number; done: boolean };
export type PastDay = { day: Day; state: 'lit' | 'rest' | 'open'; mode: string; done: number; total: number; stops: PastStop[] };

/**
 * The days before today, newest first, as they were: the stops planned that day and which were done.
 * Stops since archived keep their name. Days before the first habit are left out.
 */
export function pastDays(d: Hist, everyHabit: readonly Habit[], modes: Modes, today: Day, count: number): PastDay[] {
  const byId = new Map(everyHabit.map((h) => [h.id, h]));
  const first = firstDay(d);
  const out: PastDay[] = [];
  for (let i = 1; i <= count; i++) {
    const day = addDays(today, -i);
    if (day < first) break;
    const info = dayInfo(d, day, modes);
    const done = new Set(info.done);
    // An optional stop left open is not a miss, so it is not listed.
    const stops = info.planned.filter((id) => done.has(id) || !info.optional.includes(id))
      .map((id) => ({ id, name: byId.get(id)?.name ?? 'Removed stop', time: byId.get(id)?.time ?? 0, done: done.has(id) }))
      .sort((a, b) => a.time - b.time);
    out.push({ day, state: info.state, mode: info.mode, done: stops.filter((s) => s.done).length, total: stops.length, stops });
  }
  return out;
}
