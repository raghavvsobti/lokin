import { stat } from '@/lib/stats';
import { addDays, atMin, dayKey, diffDays, eachDay, minOf, weekday, type Day, type Ms } from '@/lib/time';
import { MEALS, type DayLog } from '@/features/checkin/logic';
import { goalOn, waterOn } from '@/features/water/logic';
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

const before = (w: Window): Range => (w.period === 'Month'
  ? (() => { const m = lastMonth(w.startDay); return { from: m.startDay, to: m.endDay }; })()
  : { from: addDays(w.startDay, -7), to: addDays(w.startDay, -1) });

export type Range = { from: Day; to: Day };
export type SleepIn = { avgMin: number; nights: number; worst: { day: Day; min: number } | null };
export type MealsIn = { healthy: number; okay: number; junk: number; skipped: number; drinkNights: number; lastParty: Day | null; /** Days with any answer. */ days: Day[] };
type Body = { day: Day; sleepMin: number | null; steps: number | null; deletedAt: number | null };
type WaterSnap = { entries: Parameters<typeof waterOn>[0]; goalHistory: Parameters<typeof goalOn>[0] };

const liveRows = <T extends { deletedAt: number | null }>(rows: readonly T[] | undefined): T[] => (rows ?? []).filter((r) => r.deletedAt === null);

/** Sleep from the nights the user entered. Fewer than 3 nights is no data. Pure: reads the glow snapshot a stat hands over. */
export function sleepFrom(body: readonly Body[] | undefined, range: Range): SleepIn | null {
  const rows = liveRows(body).filter((b) => b.day >= range.from && b.day <= range.to && b.sleepMin !== null && b.sleepMin > 0) as { day: Day; sleepMin: number }[];
  if (rows.length < 3) return null;
  const worst = rows.reduce((a, b) => (b.sleepMin < a.sleepMin ? b : a));
  return { avgMin: Math.round(rows.reduce((a, b) => a + b.sleepMin, 0) / rows.length), nights: rows.length, worst: { day: worst.day, min: worst.sleepMin } };
}

/** Average steps over the days that have a count. Fewer than 3 days is no data. */
export function stepsFrom(body: readonly Body[] | undefined, range: Range): { avg: number; days: number } | null {
  const rows = liveRows(body).filter((b) => b.day >= range.from && b.day <= range.to && b.steps !== null && b.steps > 0) as { steps: number }[];
  if (rows.length < 3) return null;
  return { avg: Math.round(rows.reduce((a, b) => a + b.steps, 0) / rows.length), days: rows.length };
}

/** Water per day over a range. Days without a tap count 0 only when at least one day has a tap. */
export function waterFrom(w: WaterSnap | undefined, range: Range): { avgMl: number | null; goalMl: number | null } {
  if (!w) return { avgMl: null, goalMl: null };
  const days = eachDay(range);
  const totals = days.map((d) => waterOn(w.entries, d));
  const any = totals.some((n) => n > 0);
  return { avgMl: any ? Math.round(totals.reduce((a, b) => a + b, 0) / days.length) : null, goalMl: goalOn(w.goalHistory, range.to) };
}

/** Meals and drinks the user answered in the daily check-in. Null when nothing was answered in the range. */
export function mealsFrom(logs: readonly DayLog[] | undefined, range: Range): MealsIn | null {
  const out: MealsIn = { healthy: 0, okay: 0, junk: 0, skipped: 0, drinkNights: 0, lastParty: null, days: [] };
  for (const d of logs ?? []) {
    if (d.day < range.from || d.day > range.to) continue;
    let any = d.drinks !== null;
    for (const m of MEALS) {
      const l = d.meals[m];
      if (!l) continue;
      any = true;
      if (l.skipped) out.skipped++;
      else if (l.food === 'Healthy') out.healthy++;
      else if (l.food === 'Okay') out.okay++;
      else if (l.food === 'Junk') out.junk++;
    }
    if (d.drinks === 'A few' || d.drinks === 'Party') out.drinkNights++;
    if (d.drinks === 'Party') { const night = addDays(d.day, -1); if (!out.lastParty || night > out.lastParty) out.lastParty = night; }
    if (any) out.days.push(d.day);
  }
  out.days.sort();
  return out.days.length ? out : null;
}

/** Mood pages in a range: how many carry a mood and how many of those are Low. Null when no page has a mood. */
export function moodFrom(entries: readonly { day: Day; mood: string | null; deletedAt: number | null }[] | undefined, range: Range): { logged: number; lows: number } | null {
  const rows = liveRows(entries).filter((e) => e.day >= range.from && e.day <= range.to && e.mood !== null);
  return rows.length ? { logged: rows.length, lows: rows.filter((e) => e.mood === 'Low').length } : null;
}

export function gather(w: Window, at: Ms, scheduledFor?: Ms): PeriodStats {
  const range = { from: w.startDay, to: w.endDay };
  const prev = before(w);
  const atEnd = atMin(w.endDay, 12 * 60);
  const hw = safe(() => stat('recap.habitWindow', range, at)) ?? { expected: 0, done: 0, activeDays: 0, days: [], misses: [] };
  const sleep = safe(() => stat('recap.sleepIn', range, at));
  const prevSleep = safe(() => stat('recap.sleepIn', prev, at));
  const steps = safe(() => stat('recap.stepsIn', range, at));
  const prevSteps = safe(() => stat('recap.stepsIn', prev, at));
  const water = safe(() => stat('recap.waterIn', range, at));
  const prevWater = safe(() => stat('recap.waterIn', prev, at));
  const meals = safe(() => stat('recap.mealsIn', range, at));
  const prevMeals = safe(() => stat('recap.mealsIn', prev, at));
  const mood = safe(() => stat('recap.moodIn', range, at));
  const lowDays = mood ? mood.lows : null;
  const prevHabits = safe(() => stat('recap.habitWindow', prev, at));
  // Showing up is any habit tick, journal page, reading or gym day, so a week of only writing is not "quiet".
  const active = new Set<Day>([
    ...hw.days,
    ...(safe(() => stat('journal.pageDays', range, at)) ?? []),
    ...(safe(() => stat('reading.readDays', range, at)) ?? []),
    ...(meals?.days ?? []),
  ]);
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
    steps: steps ? { ...steps, prevAvg: prevSteps?.avg ?? null } : null,
    meals: meals ? { healthy: meals.healthy, okay: meals.okay, junk: meals.junk, skipped: meals.skipped, drinkNights: meals.drinkNights, lastParty: meals.lastParty, prevJunk: prevMeals ? prevMeals.junk : null } : null,
    waterAvgMl: water?.avgMl ?? null, waterGoalMl: water?.goalMl ?? null,
    // The last window's numbers, for "up 12 points on last week". Counts are not compared while the window is still running.
    partial: dayKey(at) <= w.endDay,
    prev: {
      habitRate: prevHabits && prevHabits.expected > 0 ? Math.round((prevHabits.done / prevHabits.expected) * 100) : null,
      gym: safe(() => stat('gym.daysIn', prev, at)), pages: safe(() => stat('reading.pagesIn', prev, at)), journal: safe(() => stat('journal.pagesIn', prev, at)),
      waterAvgMl: prevWater?.avgMl ?? null,
    },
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
