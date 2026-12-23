import { addDays, type Day } from '@/lib/time';

export type UsageRun = { /** Days in a row up to today, or up to yesterday when today is not marked yet. */ run: number; /** The longest run ever. */ best: number; /** Days Betterish was opened in all. */ total: number; /** True when today is marked. */ today: boolean };

/** How many days to keep. A longer history only costs space; `best` and `total` carry the rest. */
export const KEEP = 400;

/** The current run, the best run and the total, from the days Betterish was opened. Pure. */
export function usageRun(days: readonly Day[], today: Day, best = 0, total = 0): UsageRun {
  const set = new Set(days);
  const has = set.has(today);
  let run = 0;
  let d = has ? today : addDays(today, -1);
  while (set.has(d)) { run += 1; d = addDays(d, -1); }
  // The longest run inside the days kept.
  let longest = 0;
  let cur = 0;
  let prev: Day | null = null;
  for (const k of [...set].sort()) {
    cur = prev !== null && addDays(prev, 1) === k ? cur + 1 : 1;
    if (cur > longest) longest = cur;
    prev = k;
  }
  return { run, best: Math.max(best, longest, run), total: Math.max(total, set.size), today: has };
}

/** The days with today added, oldest dropped past `KEEP`. Returns the same list when today is already in. */
export function withDay(days: readonly Day[], today: Day): readonly Day[] {
  if (days.includes(today)) return days;
  return [...days, today].sort().slice(-KEEP);
}

/** One short line for the run. */
export function usageLine(u: UsageRun): string {
  if (u.run <= 0) return 'Open Betterish tomorrow too and a run starts.';
  if (u.run === 1) return 'Day one. Come back tomorrow.';
  if (u.run >= u.best && u.run >= 3) return 'Your longest run yet.';
  return `Your best is ${u.best} days.`;
}
