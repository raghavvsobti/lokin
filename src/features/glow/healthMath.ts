import { dayKey, type Day, type Ms } from '@/lib/time';

/** One sleep session as Health Connect gives it. Apps can write overlapping copies of one night. */
export type SleepSpan = { start: Ms; end: Ms };

/**
 * Minutes asleep per morning: each night belongs to the day it ended on, the same rule as a
 * night logged by hand. Overlapping sessions (a watch and a phone both logging) count once.
 */
export function sleepByDay(spans: readonly SleepSpan[]): Record<Day, number> {
  const byDay: Record<Day, SleepSpan[]> = {};
  for (const s of spans) {
    if (!(s.end > s.start)) continue;
    (byDay[dayKey(s.end)] ??= []).push(s);
  }
  const out: Record<Day, number> = {};
  for (const [day, list] of Object.entries(byDay)) {
    list.sort((a, b) => a.start - b.start);
    let total = 0;
    let curS = list[0]!.start;
    let curE = list[0]!.end;
    for (const s of list.slice(1)) {
      if (s.start <= curE) curE = Math.max(curE, s.end);
      else { total += curE - curS; curS = s.start; curE = s.end; }
    }
    total += curE - curS;
    out[day] = Math.min(16 * 60, Math.round(total / 60000));
  }
  return out;
}

export type HealthDay = { day: Day; steps: number | null; sleepMin: number | null };
