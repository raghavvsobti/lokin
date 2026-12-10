import { live } from '@/lib/record';
import { stat } from '@/lib/stats';
import { addDays, atMin, diffDays, eachDay, minOf, weekday, type Day, type Ms } from '@/lib/time';
import { useGlow } from '@/features/glow/store';
import { useJournal } from '@/features/journal/store';
import { goalOn, waterOn } from '@/features/water/logic';
import { useWater } from '@/features/water/store';
import type { PeriodStats } from './compute';
import { lastMonth, type Window } from './windows';

/**
 * Reads the numbers a recap is built from. Other groups' numbers come through stats; habits are read
 * from the habits snapshot until it publishes a stat for a window. Null means its owner has nothing.
 */
export type HabitWindow = { expected: number; done: number; activeDays: number; /** Days with a tick. */ days: Day[]; misses: PeriodStats['habitMisses'] };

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
    if (e) misses.push({ id: hb.id, name: hb.name, missed: e - d, expected: e });
  }
  misses.sort((a, b) => b.missed / b.expected - a.missed / a.expected || b.missed - a.missed);
  const tickDays = [...new Set<Day>(ticks.map((t) => t.day))].sort();
  return { expected, done, activeDays: tickDays.length, days: tickDays, misses };
}

/** A stat that is not registered (its owner is not built yet) counts as no data. */
function safe<T>(fn: () => T | null): T | null {
  try { return fn(); } catch { return null; }
}

type Range = { from: Day; to: Day };
const before = (w: Window): Range => (w.period === 'Month'
  ? (() => { const m = lastMonth(w.startDay); return { from: m.startDay, to: m.endDay }; })()
  : { from: addDays(w.startDay, -7), to: addDays(w.startDay, -1) });

/** Sleep from the nights the user entered. Fewer than 3 nights is no data. */
export function sleepIn(range: Range): { avgMin: number; nights: number; worst: { day: Day; min: number } | null } | null {
  const rows = live(useGlow.getState().body).filter((b) => b.day >= range.from && b.day <= range.to && b.sleepMin !== null && b.sleepMin > 0) as { day: Day; sleepMin: number }[];
  if (rows.length < 3) return null;
  const worst = rows.reduce((a, b) => (b.sleepMin < a.sleepMin ? b : a));
  return { avgMin: Math.round(rows.reduce((a, b) => a + b.sleepMin, 0) / rows.length), nights: rows.length, worst: { day: worst.day, min: worst.sleepMin } };
}

/** Water per day over a range. Days without a tap count 0 only when at least one day has a tap. */
export function waterIn(range: Range): { avgMl: number | null; goalMl: number | null } {
  const w = useWater.getState();
  const days = eachDay(range);
  const totals = days.map((d) => waterOn(w.entries, d));
  const any = totals.some((n) => n > 0);
  return { avgMl: any ? Math.round(totals.reduce((a, b) => a + b, 0) / days.length) : null, goalMl: goalOn(w.goalHistory, range.to) };
}

export function gather(w: Window, at: Ms, scheduledFor?: Ms): PeriodStats {
  const range = { from: w.startDay, to: w.endDay };
  const prev = before(w);
  const atEnd = atMin(w.endDay, 12 * 60);
  const hw = safe(() => stat('recap.habitWindow', range, at)) ?? { expected: 0, done: 0, activeDays: 0, days: [], misses: [] };
  // Showing up is any habit tick, journal page, reading or gym day, so a week of only writing is not "quiet".
  const active = new Set<Day>([
    ...hw.days,
    ...(safe(() => stat('journal.pageDays', range, at)) ?? []),
    ...(safe(() => stat('reading.readDays', range, at)) ?? []),
  ]);
  const sleep = safe(() => sleepIn(range));
  const prevSleep = safe(() => sleepIn(prev));
  const water = safe(() => waterIn(range));
  const lows = safe(() => live(useJournal.getState().entries).filter((e) => e.day >= w.startDay && e.day <= w.endDay && e.mood !== null));
  const lowDays = lows && lows.length ? lows.filter((e) => e.mood === 'Low').length : null;
  const prevBest = w.period === 'Week'
    ? (() => {
      const counts = [1, 2, 3].map((k) => safe(() => stat('habits.litDays', { from: addDays(w.startDay, -7 * k), to: addDays(w.endDay, -7 * k) }, at))).filter((x): x is Day[] => !!x);
      return counts.length ? Math.max(...counts.map((c) => c.length)) : null;
    })()
    : null;
  const meds = safe(() => stat('medicine.missed', range, at)) ?? [];
  const expiring = safe(() => stat('medicine.expiring', 30, at)) ?? [];
  return {
    period: w.period, startDay: w.startDay, endDay: w.endDay, days: eachDay(range).length,
    habitExpected: hw.expected, habitDone: hw.done, activeDays: Math.max(active.size, safe(() => stat('gym.daysIn', range, at)) ?? 0), habitMisses: hw.misses,
    gymSessions: safe(() => stat('gym.daysIn', range, at)), pagesRead: safe(() => stat('reading.pagesIn', range, at)), journalPages: safe(() => stat('journal.pagesIn', range, at)),
    litDays: hw.expected > 0 ? (safe(() => stat('habits.litDays', range, at)) ?? []).length : null,
    showedUp: hw.expected > 0 ? hw.days.length : null,
    mainStreak: hw.expected > 0 ? safe(() => stat('habits.mainStreak', undefined, atEnd)) : null,
    prevBestLit: prevBest,
    booksDone: safe(() => stat('reading.booksDoneIn', range, at)),
    sleep: sleep ? { ...sleep, prevAvgMin: prevSleep?.avgMin ?? null } : null,
    waterAvgMl: water?.avgMl ?? null, waterGoalMl: water?.goalMl ?? null,
    eatOut: safe(() => stat('glow.eatOutCount', range, at)), prevEatOut: safe(() => stat('glow.eatOutCount', prev, at)),
    // The call gap is not in the stat, so every call counts as late by 14 days for scoring only.
    calls: (safe(() => stat('squad.overdueCalls', undefined, at)) ?? []).map((c) => ({ name: c.name, late: c.daysLate, every: 14 })),
    missedDoses: meds.map((m) => ({ med: m.name, n: m.n, style: 'Notification' as const })),
    expiring: expiring.filter((m) => m.expiry).map((m) => ({ name: m.name, daysLeft: diffDays(w.endDay, m.expiry!), date: m.expiry! })),
    lowDays,
    deliveredMin: scheduledFor == null ? null : minOf(scheduledFor),
    book: safe(() => stat('reading.currentPage', undefined, at)),
  };
}
