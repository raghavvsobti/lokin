import type { Snap } from '@/lib/stats';
import { addDays, type Day } from '@/lib/time';

/** What one square can be coloured by. */
export const LENSES = ['Mood', 'Habits', 'Food', 'Sleep', 'Water', 'Drinks'] as const;
export type Lens = (typeof LENSES)[number];

/** 3 is the good end, 1 the rough end. A day with nothing logged has no entry. */
export type Level = 1 | 2 | 3;
export type Pixels = Record<Day, Level>;

export const LEGEND: Record<Lens, [string, string, string]> = {
  Mood: ['Good', 'Okay', 'Low'],
  Habits: ['3 or more done', '1 or 2 done', 'None done'],
  Food: ['Mostly healthy', 'Mixed', 'Mostly junk'],
  Sleep: ['7 hours or more', '5 to 7 hours', 'Under 5 hours'],
  Water: ['Hit the goal', 'Half way', 'Under half'],
  Drinks: ['Dry night', 'A few', 'Party'],
};

type Need = Pick<Snap, 'journal' | 'habits' | 'checkin' | 'glow' | 'water'>;
const alive = <T extends { deletedAt?: number | null }>(xs: readonly T[] | undefined): T[] => (xs ?? []).filter((x) => x.deletedAt == null);

/** The colour level of every logged day in `year` for one lens. Pure: reads the snapshots only. */
export function pixelsFor(s: Need, lens: Lens, year: number, today: Day): Pixels {
  const out: Pixels = {};
  const inYear = (d: Day) => d.startsWith(`${year}-`) && d <= today;
  if (lens === 'Mood') {
    for (const e of alive(s.journal?.entries)) if (e.mood && inYear(e.day)) out[e.day] = e.mood === 'Good' ? 3 : e.mood === 'Okay' ? 2 : 1;
  } else if (lens === 'Habits') {
    const n: Record<Day, number> = {};
    for (const t of s.habits?.ticks ?? []) if (inYear(t.day)) n[t.day] = (n[t.day] ?? 0) + 1;
    // Days with no tick only count once habits existed: from the first tick on.
    const first = Object.keys(n).sort()[0];
    if (first) for (let d = first; d <= today && inYear(d); d = addDays(d, 1)) out[d] = (n[d] ?? 0) >= 3 ? 3 : (n[d] ?? 0) >= 1 ? 2 : 1;
  } else if (lens === 'Food') {
    for (const d of s.checkin?.days ?? []) {
      if (!inYear(d.day)) continue;
      const meals = Object.values(d.meals).filter((m) => m && !m.skipped && m.food);
      if (!meals.length) continue;
      const score = meals.reduce((a, m) => a + (m!.food === 'Healthy' ? 1 : m!.food === 'Junk' ? -1 : 0), 0) / meals.length;
      out[d.day] = score > 0.34 ? 3 : score < -0.34 ? 1 : 2;
    }
  } else if (lens === 'Sleep') {
    for (const b of alive(s.glow?.body)) if (b.sleepMin != null && inYear(b.day)) out[b.day] = b.sleepMin >= 420 ? 3 : b.sleepMin >= 300 ? 2 : 1;
  } else if (lens === 'Water') {
    const ml: Record<Day, number> = {};
    for (const e of alive(s.water?.entries)) if (inYear(e.day)) ml[e.day] = (ml[e.day] ?? 0) + e.ml;
    const goal = s.water?.goal || 2000;
    for (const [d, v] of Object.entries(ml)) out[d] = v >= goal ? 3 : v >= goal / 2 ? 2 : 1;
  } else {
    // Drinks are logged the morning after, so they colour the night before.
    for (const d of s.checkin?.days ?? []) {
      if (!d.drinks) continue;
      const night = addDays(d.day, -1);
      if (inYear(night)) out[night] = d.drinks === 'None' ? 3 : d.drinks === 'A few' ? 2 : 1;
    }
  }
  return out;
}

export type Tally = { logged: number; counts: [number, number, number]; bestRun: number };

/** How many days sit at each level (good, middle, rough) and the longest run of good days. */
export function tally(p: Pixels): Tally {
  const days = Object.keys(p).sort();
  const counts: [number, number, number] = [0, 0, 0];
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of days) {
    counts[3 - p[d]!] += 1;
    if (p[d] === 3) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; prev = d; best = Math.max(best, run); } else { run = 0; prev = null; }
  }
  return { logged: days.length, counts, bestRun: best };
}

/** Days in a month of a year. */
export const daysIn = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();
