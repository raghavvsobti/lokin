/** Claim what the hooks have earned. Every claim is safe to repeat: a reward is given once for its `ref`. */
import { addBoughtFreeze, boughtFreezesInHand } from '@/features/habits/actions';
import { stat } from '@/lib/stats';
import { dayKey, now, startOfWeek, type Day } from '@/lib/time';

import { balanceNow } from './actions';
import { BET, betPayout, weekEnd, weekOf } from './hooks';
import { FREEZE_CAP, itemOf } from './items';
import { SHARDS_PER_FREEZE } from './route';
import { readHooks, type HooksState } from './state';
import { useSparkStore } from './store';

export const hooksNow = (): HooksState => readHooks(now(), useSparkStore.getState());

/** What a sync gave, for a short message. */
export type Given = { spark: number; badges: string[] };

/** Take the daily spin. Gives its result once for the day, after the first tick. */
export function spin(): { ok: true; spark: number; shards: number; look?: string } | { ok: false; reason: string } {
  const h = hooksNow();
  if (h.spin.used) return { ok: false, reason: 'You already spun today.' };
  if (!h.spin.ready || !h.spin.result) return { ok: false, reason: 'Tick a habit first, then spin.' };
  const r = h.spin.result;
  const st = useSparkStore.getState();
  const at = now();
  st.reward({ ref: `spin:${h.today}`, kind: 'spin', spark: r.spark, shards: r.shards, day: h.today, at, ...(r.look ? { look: r.look } : null), note: 'Daily spin' });
  return { ok: true, spark: r.spark, shards: r.shards, ...(r.look ? { look: r.look } : null) };
}

/** Bet Spark on a habit: tick it `count` times from today to Sunday. One bet a week, on every phone. The stake is the one thing that can leave your balance. */
export function placeBet(habitId: string, count: number, stake: number): { ok: true } | { ok: false; reason: string } {
  const h = hooksNow();
  if (!h.bet.canPlace) return { ok: false, reason: 'You already have a bet this week.' };
  if (!Number.isInteger(stake) || stake < BET.min || stake > BET.max || stake % BET.step !== 0) return { ok: false, reason: `Bet between ${BET.min} and ${BET.max} Spark.` };
  const today = dayKey();
  const rows = stat('habits.tickCounts', { from: today, to: weekEnd(today) }) ?? [];
  const row = rows.find((r) => r.id === habitId);
  if (!row || row.planned < 1) return { ok: false, reason: 'That habit has no days left this week.' };
  if (!Number.isInteger(count) || count < 1 || count > row.planned) return { ok: false, reason: `Pick 1 to ${row.planned} ticks.` };
  const have = balanceNow();
  if (have < stake) return { ok: false, reason: `You need ${stake - have} more Spark.` };
  const st = useSparkStore.getState();
  const at = now();
  // One id for the week's bet and its stake, so two phones that both place one merge to one bet and one stake.
  const id = `bet:${weekOf(today)}`;
  st.spend('bet', stake, at, undefined, id);
  st.placeBet({ id, week: weekOf(today), from: today, habitId, name: row.name, count, stake, at, result: null });
  return { ok: true };
}

/** Turn 5 freeze shards into a bought freeze. */
export function shardsToFreeze(): { ok: true } | { ok: false; reason: string } {
  const have = stat('spark.summary')?.shards ?? 0;
  if (have < SHARDS_PER_FREEZE) return { ok: false, reason: `You need ${SHARDS_PER_FREEZE - have} more shards.` };
  if (boughtFreezesInHand() >= FREEZE_CAP) return { ok: false, reason: `You already hold ${FREEZE_CAP} bought freezes.` };
  // The freeze record is the proof the shards were used, so every phone counts them alike.
  addBoughtFreeze('shard');
  return { ok: true };
}

/**
 * Give everything that is earned and not given yet: the bounty, boss day, season quests, won or lost bets
 * and badges. Run at launch and when Spark changes. Never takes Spark away except a lost bet's stake, which
 * was taken when the bet was placed.
 */
export function syncHooks(): Given {
  const st = useSparkStore.getState();
  const at = now();
  const h = readHooks(at, st);
  let spark = 0;
  const give = (ref: string, kind: 'bounty' | 'boss' | 'bet' | 'season', amount: number, day: Day, note: string) => {
    if ((useSparkStore.getState().rewards ?? []).some((r) => r.ref === ref)) return;
    useSparkStore.getState().reward({ ref, kind, spark: amount, shards: 0, day, at, note });
    spark += amount;
  };
  if (h.bounty.done && !h.bounty.claimed) give(`bounty:${h.bounty.week}`, 'bounty', h.bounty.reward, h.today, 'Weekly bounty');
  if (h.boss.done && !h.boss.claimed) give(`boss:${h.boss.day}`, 'boss', h.boss.reward, h.today, 'Boss day');
  for (const s of h.seasons) if (s.done && !s.claimed) give(`season:${s.key}`, 'season', s.reward, h.today, `${s.name} quest`);
  for (const b of st.bets ?? []) {
    if (b.result !== null) continue;
    const rows = stat('habits.tickCounts', { from: b.from, to: weekEnd(b.from) }) ?? [];
    const ticks = rows.find((r) => r.id === b.habitId)?.ticks ?? 0;
    if (ticks >= b.count) {
      useSparkStore.getState().settleBet(b.id, 'won');
      give(`bet:${b.id}`, 'bet', betPayout(b.stake), h.today, 'Bet won');
    } else if (h.today > weekEnd(b.from)) {
      useSparkStore.getState().settleBet(b.id, 'lost');
    }
  }
  // Badges read the rewards just given, so the boss and bet badges land in the same pass.
  const after = useSparkStore.getState();
  const fresh = readHooks(at, after).qualified.filter((id) => !after.badges?.[id]);
  for (const id of fresh) after.badge(id, at);
  return { spark, badges: fresh };
}

export const lookName = (id: string): string => itemOf(id)?.name ?? id;

/**
 * Once a week, on the first open of the week: unspent Spark grows 2%, up to 50. It is paid into the jar
 * and counts toward the balance, not toward levels. A week is paid once. Nothing is written for an
 * empty balance, so a phone with nothing earned still reads as empty.
 * @returns the Spark the jar grew by
 */
export function payJar(today: Day = dayKey()): number {
  const week = startOfWeek(today);
  const ref = `jar:${week}`;
  const st = useSparkStore.getState();
  if ((st.rewards ?? []).some((r) => r.ref === ref)) return 0;
  const grow = stat('spark.summary')?.jarNext ?? 0;
  if (grow <= 0) return 0;
  st.reward({ ref, kind: 'jar', spark: grow, shards: 0, day: today, at: now(), note: 'Spark jar' });
  return grow;
}
