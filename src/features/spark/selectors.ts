import { defineStat, registerStats, stat, type Snap } from '@/lib/stats';
import { addDays, dayKey, startOfWeek, type Day, type DayRange, type Ms } from '@/lib/time';

import { balanceOf, blankInput, blankKinds, earnedOver, hasChain, sumDays, windowOf, type EarnInput, type Kind } from './earn';
import { goldenOf, type Golden } from './golden';
import { jarGrowth } from './jar';
import { progress, type Progress } from './levels';
import { shardsFromLevels, stopOf, type Stop } from './route';
import { STORES } from './stores';
import { boostDaysOf, jarTotal, ownedOf, rewardsTotal, spentTotal, spinShards } from './store';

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
  /** The town this level has reached, and the lap. */
  stop: Stop;
  /** Spark added to the balance by the jar. Not part of lifetime. */
  jar: number;
  /** What the jar would add now, if a week turned: 2% of what is unspent, up to 50. */
  jarNext: number;
  /** Spark from spins, bounties, boss days, bets and quests, counted in lifetime. */
  rewards: number;
  /** Freeze shards in hand: from levels and spins, less the ones turned into freezes. */
  shards: number;
  /** Ticks today that were on time, and whether three in a row lit the blue flame. */
  onTimeToday: number;
  /** Habits ticked today. */
  tickedToday: number;
  blueFlame: boolean;
  /** The quiet mode switch. */
  quiet: boolean;
};

/** The golden hour of today. Other parts of the app read it to ping when it starts. */
export type GoldenHour = Golden;

declare module '@/lib/stats' {
  interface StatMap {
    /** One number set for the Spark screen, the badge, the pop and the level up. */
    'spark.summary': { arg: void; value: SparkSummary };
    /** Freezes in hand: earned by lit days, and bought. */
    'habits.freezes': { arg: void; value: { earned: number; bought: number } };
    /** Everything bought and unlocked: travelers, marks and looks. Other screens read it to show a lock. */
    'spark.owned': { arg: void; value: readonly string[] };
    /** Today's golden hour: the hour that pays double. Same for the same day. */
    'spark.goldenHour': { arg: void; value: GoldenHour };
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
    times: safe(() => stat('habits.tickTimes', range, at), blank.times),
    people: safe(() => stat('squad.sparkPeople', range, at), blank.people),
    visits: safe(() => stat('discover.firstVisits', range, at), blank.visits),
    zenDnd: safe(() => stat('zen.dndDays', range, at), blank.zenDnd),
    word: safe(() => stat('words.playedDays', range, at), blank.word),
    quit: safe(() => quitIn(range, at), blank.quit),
  };
}

/** Days a private log counts, read by name so Spark works before that stat exists. The stat gives every day up to today. */
function quitIn(range: DayRange, at: Ms): Day[] {
  const read = stat as unknown as (id: string, arg?: unknown, at?: Ms) => unknown;
  const all = read('private.quitDays', undefined, at);
  return Array.isArray(all) ? (all as Day[]).filter((d) => d >= range.from && d <= range.to) : [];
}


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

const shardFreezeCount = (at: Ms): number => safe(() => stat('habits.shardFreezes', undefined, at), 0);

function summarise(s: Snap, at: Ms): SparkSummary {
  const today = dayKey(at);
  const boostDays = boostDaysOf(s.spark);
  // Days already rolled into `before` never count again, even when the phone's date goes forward and back.
  const win = windowOf(today, s.spark.rolled);
  const input = win.from > win.to ? blankInput() : sparkInput(win, at, boostDays);
  const all = win.from > win.to ? { total: 0, byDay: {} as Record<Day, number>, byKind: blankKinds(), parts: {} } : earnedOver(input, win);
  // The week is the last 7 days of the same pass, so each day keeps the streak it had in the window.
  const wk = sumDays(all, { from: addDays(today, -6), to: today });
  const rewards = rewardsTotal(s.spark);
  const lifetime = all.total + s.spark.before + rewards;
  const spent = spentTotal(s.spark);
  const jar = jarTotal(s.spark);
  const balance = balanceOf(lifetime + jar, spent);
  // Spark made earlier this calendar week is not yet in the jar's base.
  const weekToDate = sumDays(all, { from: startOfWeek(today), to: today }).total;
  const times = input.times[today] ?? [];
  return {
    today,
    lifetime,
    spent,
    balance,
    earnedToday: all.byDay[today] ?? 0,
    week: wk.byKind,
    weekTotal: wk.total,
    level: progress(lifetime),
    boughtFreezes: safe(() => stat('habits.freezes', undefined, at), { earned: 0, bought: 0 }).bought,
    boostToday: boostDays.includes(today),
    stop: stopOf(progress(lifetime).level),
    jar,
    jarNext: jarGrowth(balance - weekToDate),
    rewards,
    shards: Math.max(0, shardsFromLevels(progress(lifetime).level) + spinShards(s.spark) - ((s.spark.shardsUsed ?? 0) + shardFreezeCount(at)) * 5),
    onTimeToday: times.filter((t) => t.onTime).length,
    tickedToday: input.ticks[today] ?? 0,
    blueFlame: hasChain(times),
    quiet: s.spark.quiet === true,
  };
}

registerStats([
  defineStat({ id: 'spark.owned', needs: ['spark'], daily: false, fn: (s) => ownedOf(s.spark) }),
  defineStat({ id: 'spark.goldenHour', needs: [], fn: (_s, at) => goldenOf(dayKey(at)) }),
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

import './state';
