import { newId } from '@/lib/id';
import { persisted } from '@/lib/store';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';

/** One thing bought. `day` is the day a double Spark day counts for. */
export type Purchase = { id: string; item: string; cost: number; at: Ms; day?: Day };

export type SparkData = {
  /** Everything bought, oldest first. */
  spent: Purchase[];
  /** Unlocked road travelers and done marks. */
  owned: string[];
  /** Spark carried from days older than the 365 day window. */
  before: number;
  /** The last day already rolled into `before`. Empty before the first open. */
  rolled: Day;
  /** The day a bought double Spark day counts for. */
  boostDay: Day | null;
  /** The last level the person saw celebrated on this phone. Null until the first look. */
  seenLevel: number | null;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    spark: SparkData;
  }
}

export const empty = (): SparkData => ({ spent: [], owned: [], before: 0, rolled: '', boostDay: null, seenLevel: null });

/** Sample: yesterday was a double Spark day, bought the day before. */
export const seed = (at: Ms): SparkData => {
  const day = addDays(dayKey(at), -1);
  return { spent: [{ id: 'seed:spark:boost', item: 'boost', cost: 150, at: at - 2 * 86_400_000, day }], owned: [], before: 0, rolled: '', boostDay: day, seenLevel: null };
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
    spend: (item: string, cost: number, at: Ms, day?: Day) => set((s) => ({ spent: [...s.spent, { id: newId(), item, cost, at, ...(day ? { day } : null) }] })),
    unlock: (id: string) => set((s) => (s.owned.includes(id) ? {} : { owned: [...s.owned, id] })),
    setBoostDay: (boostDay: Day | null) => set({ boostDay }),
    /** Carry older days into the stored baseline. */
    roll: (rolled: Day, before: number) => set({ rolled, before }),
    seeLevel: (level: number) => set({ seenLevel: level }),
  }),
});

/** Days that count twice: every double Spark day ever bought. */
export const boostDaysOf = (d: Pick<SparkData, 'spent'>): Day[] => d.spent.filter((p) => p.item === 'boost' && p.day).map((p) => p.day as Day);

export const spentTotal = (d: Pick<SparkData, 'spent'>): number => d.spent.reduce((n, p) => n + p.cost, 0);
