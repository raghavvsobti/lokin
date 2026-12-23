import { newId, seedId } from '@/lib/id';
import { persisted, type Full } from '@/lib/store';
import { addDays, dayKey, now, startOfWeek, type Day, type Ms } from '@/lib/time';

import { itemOf } from './items';

/** One thing bought. `day` is the day a double Spark day counts for. `look` is the look a mystery box gave. */
export type Purchase = { id: string; item: string; cost: number; at: Ms; day?: Day; look?: string };

/** One reward given by a hook: a spin, a bounty, a boss day, a bet, a season quest, or the jar. `ref` is unique, so a reward is never given twice. `id` is the `ref`, so two phones that give it merge to one record. */
export type Reward = { id: string; ref: string; kind: 'spin' | 'bounty' | 'boss' | 'bet' | 'season' | 'jar'; spark: number; shards: number; day: Day; at: Ms; /** A look that came with it. */ look?: string; note?: string };

/** A bet on yourself: tick `count` times from `from` to the end of the week. The stake is taken when it is placed. */
export type Bet = { id: string; week: Day; from: Day; habitId: string; name: string; count: number; stake: number; at: Ms; result: 'won' | 'lost' | null };

export type SparkData = {
  /** Everything bought, oldest first. */
  spent: Purchase[];
  /**
   * Looks unlocked by older versions. Nothing writes it now: what you own is worked out from what was
   * bought and won (`ownedOf`), so two phones never overwrite each other's list.
   */
  owned: string[];
  /** Spark carried from days older than the 365 day window. */
  before: number;
  /** The last day already rolled into `before`. Empty before the first open. */
  rolled: Day;
  /** The day a bought double Spark day counts for. */
  boostDay: Day | null;
  /** The last level the person saw celebrated on this phone. Null until the first look. */
  seenLevel: number | null;
  /** Rewards from spins, bounties, boss days, bets, quests and the jar. Older saves have none. */
  rewards?: Reward[];
  /** The day each badge was earned. */
  badges?: Record<string, Ms>;
  bets?: Bet[];
  /** Shards turned into freezes by older versions. Nothing writes it now: a shard freeze is a freeze record of kind `shard`. */
  shardsUsed?: number;
  /** Quiet mode: the game stays out of the way. Spark still adds up. */
  quiet?: boolean;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    spark: SparkData;
  }
}

export const empty = (): Full<SparkData> => ({ spent: [], owned: [], before: 0, rolled: '', boostDay: null, seenLevel: null, rewards: [], badges: {}, bets: [], shardsUsed: 0, quiet: false });

/**
 * Sample: a few places already visited, a double Spark day yesterday, a running bet on Gym, one badge, and a
 * rewards trail. The New Year quest is half done from the sample ticks. Lifetime comes from the sample
 * habits and `before`, so the level shows the shelf with about eight postcards.
 */
export const seed = (at: Ms): SparkData => {
  const today = dayKey(at);
  const day = addDays(today, -1);
  const week = startOfWeek(today);
  return {
    spent: [
      { id: 'seed:spark:boost', item: 'boost', cost: 150, at: at - 2 * 86_400_000, day },
      { id: 'seed:spark:bet', item: 'bet', cost: 200, at: at - 86_400_000 },
    ],
    owned: [], before: 0, rolled: '', boostDay: day, seenLevel: null,
    rewards: [{ id: 'seed:spark:spin', ref: `spin:${addDays(today, -1)}`, kind: 'spin', spark: 25, shards: 0, day: addDays(today, -1), at: at - 86_400_000, note: 'Spin' }],
    badges: { story: at - 20 * 86_400_000 },
    bets: [{ id: 'seed:spark:bet', week, from: today > week ? week : today, habitId: seedId('habits', 'gym'), name: 'Gym', count: 4, stake: 200, at: at - 86_400_000, result: null }],
    shardsUsed: 0, quiet: false,
  };
};

/** A reward for a day that has not come yet cannot be claimed: `spin:`, `boss:` and `jar:` carry their day. */
export const isFutureRef = (ref: string, at: Ms = now()): boolean => {
  const m = /^(?:spin|boss|jar):(\d{4}-\d{2}-\d{2})$/.exec(ref);
  return m !== null && m[1]! > dayKey(at);
};

export const useSparkStore = persisted('spark', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  // What this phone has already celebrated is not shared.
  local: ['seenLevel'],
  actions: (set) => ({
    /** Write down a purchase. */
    spend: (item: string, cost: number, at: Ms, day?: Day, id: string = newId(), look?: string) => {
      set((s) => (s.spent.some((p) => p.id === id) ? {} : { spent: [...s.spent, { id, item, cost, at, ...(day ? { day } : null), ...(look ? { look } : null) }] }));
      return id;
    },
    setBoostDay: (boostDay: Day | null) => set({ boostDay }),
    /** Carry older days into the stored baseline. */
    roll: (rolled: Day, before: number) => set({ rolled, before }),
    seeLevel: (level: number) => set({ seenLevel: level }),
    /** Give a reward once: a reward with the same `ref` is never added twice. */
    reward: (r: Omit<Reward, 'id'>) => set((s) => ((s.rewards ?? []).some((x) => x.ref === r.ref) || isFutureRef(r.ref) ? {} : { rewards: [...(s.rewards ?? []), { ...r, id: r.ref }] })),
    badge: (id: string, at: Ms) => set((s) => (s.badges?.[id] ? {} : { badges: { ...(s.badges ?? {}), [id]: at } })),
    placeBet: (bet: Bet) => set((s) => ((s.bets ?? []).some((b) => b.id === bet.id || b.week === bet.week) ? {} : { bets: [...(s.bets ?? []), bet] })),
    settleBet: (id: string, result: 'won' | 'lost') => set((s) => ({ bets: (s.bets ?? []).map((b) => (b.id === id && b.result === null ? { ...b, result } : b)) })),
    setQuiet: (quiet: boolean) => set({ quiet }),
  }),
});

/**
 * Everything owned: the unlocks that were bought, the looks mystery boxes and spins gave, and whatever an older
 * version stored. Worked out from records, so it is the same on every phone once they have synced.
 */
export const ownedOf = (d: Pick<SparkData, 'spent' | 'owned'> & Pick<Partial<SparkData>, 'rewards'>): string[] => {
  const out = new Set<string>(d.owned);
  for (const p of d.spent) {
    if (p.look) out.add(p.look);
    else if (itemOf(p.item)?.kind === 'unlock') out.add(p.item);
  }
  for (const r of d.rewards ?? []) if (r.look) out.add(r.look);
  return [...out];
};

/** Days that count twice: every double Spark day ever bought. */
export const boostDaysOf = (d: Pick<SparkData, 'spent'>): Day[] => d.spent.filter((p) => p.item === 'boost' && p.day).map((p) => p.day as Day);

export const spentTotal = (d: Pick<SparkData, 'spent'>): number => d.spent.reduce((n, p) => n + p.cost, 0);

/** Spark from rewards that count toward levels. The jar grows the balance only. */
export const rewardsTotal = (d: Pick<SparkData, 'rewards'>): number => uniqueRewards(d).filter((r) => r.kind !== 'jar').reduce((n, r) => n + r.spark, 0);
export const jarTotal = (d: Pick<SparkData, 'rewards'>): number => uniqueRewards(d).filter((r) => r.kind === 'jar').reduce((n, r) => n + r.spark, 0);
/** Freeze shards given by spins. */
export const spinShards = (d: Pick<SparkData, 'rewards'>): number => uniqueRewards(d).reduce((n, r) => n + r.shards, 0);

/** One reward per `ref`. Older saves gave each reward a random id, so two phones can hold the same reward twice. */
export const uniqueRewards = (d: Pick<SparkData, 'rewards'>): Reward[] => {
  const seen = new Set<string>();
  return (d.rewards ?? []).filter((r) => (seen.has(r.ref) ? false : (seen.add(r.ref), true)));
};
