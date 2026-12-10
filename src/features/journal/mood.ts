import { daysInMonth, diffDays, parseDay, weekday, type Day, type Weekday } from '@/lib/time';
import type { JournalEntry, Mood } from './store';

/** Cells of one month: blanks before the 1st, then every day. `weekStart` 0 is Monday. */
export function monthCells(y: number, m: number, weekStart: Weekday): (Day | null)[] {
  const first = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
  const lead = (weekday(first) - weekStart + 7) % 7;
  const cells: (Day | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** Counts of each mood for the pages in a month. */
export function moodCounts(entries: readonly JournalEntry[], y: number, m: number): Record<Mood, number> & { pages: number } {
  const out = { Good: 0, Okay: 0, Low: 0, pages: 0 };
  for (const e of entries) {
    if (e.deletedAt !== null) continue;
    const p = parseDay(e.day);
    if (p.y !== y || p.m !== m) continue;
    out.pages += 1;
    if (e.mood) out[e.mood] += 1;
  }
  return out;
}

/** Low days among the last 14 days ending today. */
export function lowDaysLast14(entries: readonly JournalEntry[], today: Day): number {
  return entries.filter((e) => e.deletedAt === null && e.mood === 'Low' && diffDays(e.day, today) >= 0 && diffDays(e.day, today) < 14).length;
}

export type HabitDays = { name: string; /** Scheduled days in the last 60 that the habit was tracked. */ tracked: readonly Day[]; done: readonly Day[] };

export const PATTERN_FALLBACK = 'Write a few more pages to see a pattern';

/**
 * The habit whose days have the most Good pages, as a sentence. Needs 10 tracked days, 5 done days and
 * 5 not done days with a mood, and a gap of 20 points or more. Never claims a cause.
 */
export function pattern(habits: readonly HabitDays[], entries: readonly JournalEntry[]): string {
  const mood = new Map(entries.filter((e) => e.deletedAt === null && e.mood).map((e) => [e.day, e.mood]));
  let best: { name: string; gap: number; p: number } | null = null;
  for (const h of habits) {
    if (h.tracked.length < 10) continue;
    const done = new Set(h.done);
    const yes = h.tracked.filter((d) => done.has(d) && mood.has(d));
    const no = h.tracked.filter((d) => !done.has(d) && mood.has(d));
    if (yes.length < 5 || no.length < 5) continue;
    const rate = (days: readonly Day[]) => (days.filter((d) => mood.get(d) === 'Good').length / days.length) * 100;
    const gap = rate(yes) - rate(no);
    if (gap >= 20 && (!best || gap > best.gap)) best = { name: h.name, gap, p: Math.round(rate(yes)) };
  }
  return best ? `On days you ${best.name}, ${best.p}% of pages are Good` : PATTERN_FALLBACK;
}


