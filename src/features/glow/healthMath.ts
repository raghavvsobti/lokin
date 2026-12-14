import { addDays, dayKey, type Day, type Ms } from '@/lib/time';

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

const hmOf = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;

/**
 * What Health Connect last gave us, in words: today's steps and last night's sleep (the night that
 * ended this morning). Falls back to the newest day that has a number. Empty when nothing came.
 */
export function pulledLine(body: readonly { day: Day; steps: number | null; sleepMin: number | null; source: string; deletedAt: Ms | null }[], today: Day): string {
  const hc = body.filter((b) => b.deletedAt === null && b.source === 'health-connect').sort((a, b) => b.day.localeCompare(a.day));
  const steps = hc.find((b) => b.steps != null && b.steps > 0);
  const sleep = hc.find((b) => b.sleepMin != null && b.sleepMin > 0);
  const when = (d: Day) => (d === today ? 'today' : d === addDays(today, -1) ? 'yesterday' : 'earlier');
  const parts: string[] = [];
  if (steps) parts.push(`${new Intl.NumberFormat('en-US').format(steps.steps!)} steps ${when(steps.day)}`);
  if (sleep) parts.push(`${hmOf(sleep.sleepMin!)} of sleep${sleep.day === today ? ' last night' : ` on ${when(sleep.day)}`}`);
  return parts.join(', ');
}
