/**
 * The reasons to come back: golden hour, the daily spin, the weekly bounty, boss day, a bet on yourself,
 * seasons and badges. The rules here are pure. `hooks.state.ts` reads the app and `hooks.actions.ts` claims.
 */
import { addDays, startOfWeek, type Day } from '@/lib/time';

import { hashOf } from './golden';
import { MYSTERY_POOL } from './items';

export const weekOf = (day: Day): Day => startOfWeek(day);
export const weekEnd = (day: Day): Day => addDays(weekOf(day), 6);

/* ---------- weekly bounty ---------- */

export const BOUNTY = { reward: 75, need: 5, minPlanned: 3 } as const;

export type CountRow = { id: string; name: string; planned: number; ticks: number };

/** The weakest habit of a week: the lowest share of its planned days ticked. Habits planned on fewer than 3 days are left out. */
export function weakest(rows: readonly CountRow[]): CountRow | null {
  const ok = rows.filter((r) => r.planned >= BOUNTY.minPlanned);
  if (ok.length === 0) return null;
  return [...ok].sort((a, b) => a.ticks / a.planned - b.ticks / b.planned || b.planned - a.planned || a.name.localeCompare(b.name))[0]!;
}

/* ---------- boss day ---------- */

export const BOSS = { reward: 150 } as const;

/** The boss day of the week that starts on `week`. The same week always gives the same day. */
export const bossDay = (week: Day): Day => addDays(week, hashOf(`boss:${week}`) % 7);

/* ---------- daily spin ---------- */

export type SpinResult = { kind: 'spark' | 'shard' | 'look'; spark: number; shards: number; look?: string };

/** What the day's spin gives: 5 to 50 Spark, a freeze shard, or a look you do not own. The same day gives the same result. */
export function spinOf(day: Day, owned: readonly string[]): SpinResult {
  const h = hashOf(`spin:${day}`);
  const roll = h % 100;
  const pick = (h >>> 8);
  if (roll >= 60 && roll < 85) return { kind: 'shard', spark: 0, shards: 1 };
  if (roll >= 85) {
    const pool = MYSTERY_POOL.filter((id) => !owned.includes(id));
    if (pool.length > 0) return { kind: 'look', spark: 0, shards: 0, look: pool[pick % pool.length] };
  }
  return { kind: 'spark', spark: 5 + 5 * (pick % 10), shards: 0 };
}

/* ---------- bet on yourself ---------- */

export const BET = { min: 100, max: 500, step: 50 } as const;
export const betStakes = (): number[] => Array.from({ length: (BET.max - BET.min) / BET.step + 1 }, (_, i) => BET.min + i * BET.step);

/** What a won bet pays: twice the stake. */
export const betPayout = (stake: number): number => stake * 2;

/* ---------- mystery box ---------- */

/** The look a mystery box gives, from the id of the purchase. Same id and same shelf give the same look. */
export function mysteryPick(purchaseId: string, owned: readonly string[]): string | null {
  const pool = MYSTERY_POOL.filter((id) => !owned.includes(id));
  return pool.length === 0 ? null : pool[hashOf(`mystery:${purchaseId}`) % pool.length]!;
}

/* ---------- badges ---------- */

export type BadgeDef = { id: string; name: string; line: string };

export const BADGES: readonly BadgeDef[] = [
  { id: 'story', name: 'First story', line: 'Save your first story.' },
  { id: 'memories', name: '10 memories', line: 'Save 10 memories.' },
  { id: 'squad', name: 'Whole squad', line: 'Call everyone in your squad within a month.' },
  { id: 'streak30', name: '30 day streak', line: 'Keep the flame for 30 days in a row.' },
  { id: 'perfect', name: 'Perfect week', line: 'Light the flame on all 7 days of a week.' },
  { id: 'boss', name: 'Boss beaten', line: 'Tick every stop on time on a boss day.' },
  { id: 'bet', name: 'First bet won', line: 'Win a bet on yourself.' },
];

/** Does any Monday to Sunday week sit inside the lit days? */
export function hasPerfectWeek(lit: readonly Day[]): boolean {
  const set = new Set(lit);
  return lit.some((d) => weekOf(d) === d && [1, 2, 3, 4, 5, 6].every((n) => set.has(addDays(d, n))));
}
