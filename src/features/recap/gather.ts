import { stat } from '@/lib/stats';
import { eachDay, weekday, type Day, type Ms } from '@/lib/time';
import type { PeriodStats } from './compute';
import type { Window } from './windows';

/**
 * Reads the numbers a recap is built from. Other groups' numbers come through stats; habits are read
 * from the habits snapshot until it publishes a stat for a window. Null means its owner has nothing.
 */
export type HabitWindow = { expected: number; done: number; activeDays: number; misses: PeriodStats['habitMisses'] };

/** Habit numbers for a window, from the habits snapshot a stat hands over. */
export function habitWindow(h: { habits?: readonly any[]; ticks?: readonly any[] } | undefined, w: { startDay: Day; endDay: Day }): HabitWindow {
  const days = eachDay({ from: w.startDay, to: w.endDay });
  const habits = (h?.habits ?? []).filter((x) => x.deletedAt === null);
  const ticks = (h?.ticks ?? []).filter((t) => t.deletedAt === null && t.day >= w.startDay && t.day <= w.endDay);
  const set = new Set(ticks.map((t) => `${t.habitId}|${t.day}`));
  let expected = 0;
  let done = 0;
  const misses: PeriodStats['habitMisses'] = [];
  for (const hb of habits) {
    let e = 0;
    let d = 0;
    for (const day of days) {
      if (hb.activeFrom && day < hb.activeFrom) continue;
      if (hb.days && !hb.days[weekday(day)]) continue;
      e++;
      if (set.has(`${hb.id}|${day}`)) d++;
    }
    expected += e;
    done += d;
    if (e) misses.push({ name: hb.name, missed: e - d, expected: e });
  }
  misses.sort((a, b) => b.missed / b.expected - a.missed / a.expected || b.missed - a.missed);
  return { expected, done, activeDays: new Set(ticks.map((t) => t.day)).size, misses };
}

/** A stat that is not registered (its owner is not built yet) counts as no data. */
function safe<T>(fn: () => T | null): T | null {
  try { return fn(); } catch { return null; }
}

export function gather(w: Window, at: Ms): PeriodStats {
  const range = { from: w.startDay, to: w.endDay };
  const hw = safe(() => stat('recap.habitWindow', range, at)) ?? { expected: 0, done: 0, activeDays: 0, misses: [] };
  return {
    period: w.period, startDay: w.startDay, endDay: w.endDay, days: eachDay(range).length,
    habitExpected: hw.expected, habitDone: hw.done, activeDays: hw.activeDays, habitMisses: hw.misses,
    gymSessions: safe(() => stat('gym.daysIn', range, at)), pagesRead: safe(() => stat('reading.pagesIn', range, at)), journalPages: safe(() => stat('journal.pagesIn', range, at)),
  };
}
