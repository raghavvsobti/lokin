/** What the hooks look like right now, worked out from the app's own data. One stat, `spark.hooks`, so a screen reads one thing. */
import { defineStat, registerStats, stat } from '@/lib/stats';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';

import { BADGES, BET, BOSS, BOUNTY, bossDay, hasPerfectWeek, spinOf, weakest, weekEnd, weekOf, type CountRow, type SpinResult } from './hooks';
import { liveSeasons, type LiveSeason } from './seasons';
import { STORES } from './stores';
import { ownedOf, type Bet, type SparkData } from './store';

export type BountyState = { habit: CountRow | null; ticks: number; need: number; reward: number; done: boolean; claimed: boolean; week: Day };
export type BossState = { day: Day; today: boolean; planned: number; onTime: number; done: boolean; claimed: boolean; reward: number };
export type SpinState = { ready: boolean; used: boolean; result: SpinResult | null; ticked: boolean };
export type BetState = { current: (Bet & { ticks: number; planned: number }) | null; canPlace: boolean; settled: Bet | null };
export type SeasonState = LiveSeason & { ticks: number; done: boolean; claimed: boolean };

export type HooksState = {
  today: Day;
  spin: SpinState;
  bounty: BountyState;
  boss: BossState;
  bet: BetState;
  seasons: SeasonState[];
  /** The badges earned now by the data, whether or not they were stored yet. */
  qualified: string[];
};

declare module '@/lib/stats' {
  interface StatMap {
    'spark.hooks': { arg: void; value: HooksState };
  }
}

function safe<T>(read: () => T | null, empty: T): T {
  try {
    return read() ?? empty;
  } catch {
    return empty;
  }
}

const sum = (r: Record<Day, number>): number => Object.values(r).reduce((n, v) => n + v, 0);

/** Read every hook. `spark` is the store's data, so the stat follows it. */
export function readHooks(at: Ms, spark: SparkData): HooksState {
  const today = dayKey(at);
  const week = weekOf(today);
  const last = { from: addDays(week, -7), to: addDays(week, -1) };
  const rewards = spark.rewards ?? [];
  const has = (ref: string) => rewards.some((r) => r.ref === ref);

  const ticksToday = safe(() => stat('habits.ticksByDay', { from: today, to: today }, at), {})[today] ?? 0;
  const spun = has(`spin:${today}`);
  const spin: SpinState = { ready: ticksToday > 0 && !spun, used: spun, ticked: ticksToday > 0, result: ticksToday > 0 || spun ? spinOf(today, ownedOf(spark)) : null };

  const lastRows = safe(() => stat('habits.tickCounts', last, at), [] as CountRow[]);
  const thisRows = safe(() => stat('habits.tickCounts', { from: week, to: weekEnd(today) }, at), [] as CountRow[]);
  const target = weakest(lastRows);
  const mine = target ? thisRows.find((r) => r.id === target.id) : undefined;
  const ticks = mine?.ticks ?? 0;
  const bounty: BountyState = { habit: target, ticks, need: BOUNTY.need, reward: BOUNTY.reward, done: !!target && ticks >= BOUNTY.need, claimed: has(`bounty:${week}`), week };

  const bd = bossDay(week);
  const bossOn = bd <= today ? safe(() => stat('habits.onTimeDay', bd, at), { planned: 0, onTime: 0 }) : { planned: 0, onTime: 0 };
  const boss: BossState = { day: bd, today: bd === today, planned: bossOn.planned, onTime: bossOn.onTime, done: bossOn.planned > 0 && bossOn.onTime === bossOn.planned, claimed: has(`boss:${bd}`), reward: BOSS.reward };

  const bets = spark.bets ?? [];
  const running = bets.find((b) => b.week === week) ?? null;
  const rows = running ? safe(() => stat('habits.tickCounts', { from: running.from, to: weekEnd(running.from) }, at), [] as CountRow[]) : [];
  const row = running ? rows.find((r) => r.id === running.habitId) : undefined;
  const bet: BetState = {
    current: running ? { ...running, ticks: row?.ticks ?? 0, planned: row?.planned ?? 0 } : null,
    canPlace: running === null,
    settled: [...bets].reverse().find((b) => b.result !== null) ?? null,
  };

  const seasons: SeasonState[] = liveSeasons(today).map((s) => {
    const t = sum(safe(() => stat('habits.ticksByDay', { from: s.opens, to: today > s.to ? s.to : today }, at), {}));
    return { ...s, ticks: t, done: t >= s.quest, claimed: has(`season:${s.key}`) };
  });

  return { today, spin, bounty, boss, bet, seasons, qualified: qualifiedBadges(at, today, rewards.map((r) => r.kind), bets) };
}

/** The badges the data earns now. */
export function qualifiedBadges(at: Ms, today: Day, kinds: readonly string[], bets: readonly Bet[]): string[] {
  const year = { from: addDays(today, -364), to: today };
  const out: string[] = [];
  if (sum(safe(() => stat('stories.savedByDay', year, at), {})) > 0) out.push('story');
  if (sum(safe(() => stat('memories.savedByDay', year, at), {})) >= 10) out.push('memories');
  if (safe(() => stat('squad.calledAllMonth', undefined, at), false)) out.push('squad');
  if (safe(() => stat('habits.sparkRuns', undefined, at), { best: 0, current: 0 }).best >= 30) out.push('streak30');
  if (hasPerfectWeek(safe(() => stat('habits.litDays', year, at), [] as Day[]))) out.push('perfect');
  if (kinds.includes('boss')) out.push('boss');
  if (bets.some((b) => b.result === 'won')) out.push('bet');
  return BADGES.map((b) => b.id).filter((id) => out.includes(id));
}

registerStats([defineStat({ id: 'spark.hooks', needs: STORES, fn: (s, at) => readHooks(at, s.spark) })]);
