import { defineStat, registerStats, stat, type Snap } from '@/lib/stats';
import { addDays, dayKey, type Day, type DayRange, type Ms } from '@/lib/time';

import { balanceOf, blankInput, blankKinds, earnedOver, sumDays, windowOf, type EarnInput, type Kind } from './earn';
import { progress, type Progress } from './levels';
import { boostDaysOf, spentTotal } from './store';

export type SparkSummary = {
  today: Day;
  /** Everything ever earned: the last 365 days and what rolled into `before`. */
  lifetime: number;
  spent: number;
  /** Lifetime less spent, never below 0. */
  balance: number;
  earnedToday: number;
  /** Earned by kind over the last 7 days. */
  week: Record<Kind, number>;
  weekTotal: number;
  level: Progress;
  /** Bought freezes still in hand. */
  boughtFreezes: number;
  /** Today counts twice. */
  boostToday: boolean;
};

declare module '@/lib/stats' {
  interface StatMap {
    /** One number set for the Spark screen, the badge, the pop and the level up. */
    'spark.summary': { arg: void; value: SparkSummary };
    /** Freezes in hand: earned by lit days, and bought. */
    'habits.freezes': { arg: void; value: { earned: number; bought: number } };
  }
}

/** One read of another feature's stat. A store that cannot be read counts as no data and never crashes the layout. */
function safe<T>(read: () => T | null, empty: T): T {
  try {
    return read() ?? empty;
  } catch {
    return empty;
  }
}

/** Every day's data Spark earns from, read through the other features' stats. */
export function sparkInput(range: DayRange, at: Ms, boostDays: readonly Day[]): EarnInput {
  const blank = blankInput();
  return {
    ...blank,
    ticks: safe(() => stat('habits.ticksByDay', range, at), blank.ticks),
    steps: safe(() => stat('habits.stepsDoneByDay', range, at), blank.steps),
    flame: safe(() => stat('habits.flameDays', range, at), blank.flame),
    water: safe(() => stat('water.goalDays', range, at), blank.water),
    checkin: safe(() => stat('checkin.fullDays', range, at), blank.checkin),
    journal: safe(() => stat('journal.pageDays', range, at), blank.journal),
    zen: safe(() => stat('zen.doneDays', range, at), blank.zen),
    gym: safe(() => stat('gym.doneDays', range, at), blank.gym),
    calls: safe(() => stat('squad.callDays', range, at), blank.calls),
    memories: safe(() => stat('memories.savedByDay', range, at), blank.memories),
    stories: safe(() => stat('stories.savedByDay', range, at), blank.stories),
    boostDays,
  };
}

const STORES = ['spark', 'habits', 'today', 'stops', 'water', 'checkin', 'journal', 'zen', 'gym', 'squad', 'memories', 'stories'] as const;

/** Does every store in `b` hold the very same values as in `a`? Snapshots are new objects, their values are not. */
function sameSnap(a: Snap, b: Snap): boolean {
  const ka = Object.keys(a) as (keyof Snap)[];
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((name) => {
    const x = a[name] as Record<string, unknown> | undefined;
    const y = b[name] as Record<string, unknown> | undefined;
    if (x === y) return true;
    if (!x || !y) return false;
    const keys = Object.keys(x);
    return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k]);
  });
}

let memo: { snap: Snap; day: Day; value: SparkSummary } | null = null;

/** Forget the shared summary. Tests that rewind the clock or rebuild the stores call this. */
export function resetSparkSummary(): void {
  memo = null;
}

function summarise(s: Snap, at: Ms): SparkSummary {
  const today = dayKey(at);
  const boostDays = boostDaysOf(s.spark);
  // Days already rolled into `before` never count again, even when the phone's date goes forward and back.
  const win = windowOf(today, s.spark.rolled);
  const all = win.from > win.to ? { total: 0, byDay: {} as Record<Day, number>, byKind: blankKinds(), parts: {} } : earnedOver(sparkInput(win, at, boostDays), win);
  // The week is the last 7 days of the same pass, so each day keeps the streak it had in the window.
  const wk = sumDays(all, { from: addDays(today, -6), to: today });
  const lifetime = all.total + s.spark.before;
  const spent = spentTotal(s.spark);
  return {
    today,
    lifetime,
    spent,
    balance: balanceOf(lifetime, spent),
    earnedToday: all.byDay[today] ?? 0,
    week: wk.byKind,
    weekTotal: wk.total,
    level: progress(lifetime),
    boughtFreezes: safe(() => stat('habits.freezes', undefined, at), { earned: 0, bought: 0 }).bought,
    boostToday: boostDays.includes(today),
  };
}

registerStats([
  defineStat({
    id: 'spark.summary',
    needs: STORES,
    // The badge, the pop and the level up all read this. One result serves them while the stores and the day stay the same.
    fn: (s, at): SparkSummary => {
      const day = dayKey(at);
      if (memo && memo.day === day && sameSnap(memo.snap, s)) return memo.value;
      const value = summarise(s, at);
      memo = { snap: s, day, value };
      return value;
    },
  }),
]);
