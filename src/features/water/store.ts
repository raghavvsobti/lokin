import { isPlain, type Raw } from '@/lib/deep';
import { newId } from '@/lib/id';
import { create, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { atMin, dayKey, now, useDayKey, type Day, type Min, type Ms } from '@/lib/time';

export type WaterMode = 'Bottle' | 'Glass';
export type WaterSource = 'app' | 'widget' | 'quickadd';

/** SCOPE Rules > Water: bottle 0.5 to 2 L, glass 150 to 400 ml, goal in 0.25 L steps. */
export const BOTTLE_SIZES = [500, 750, 1000, 1500, 2000];
export const GLASS_SIZES = [150, 200, 250, 300, 400];
export const DEFAULT_GOAL = 2500;

/** One drink. Today's total is the sum of live entries whose `day` is today. */
export type WaterEntry = BaseRecord & { ml: number; at: Ms; day: Day; source: WaterSource };

export type WaterRemind = { on: boolean; start: Min; end: Min; gapMin: number };

export type WaterData = {
  mode: WaterMode;
  /** Bottle size in ml. */
  bottle: number;
  /** Glass size in ml. */
  glass: number;
  /** The goal now. `goalHistory` keeps the goal that applied on earlier days. */
  goal: number;
  goalHistory: { from: Day; goalMl: number }[];
  remind: WaterRemind;
  entries: WaterEntry[];
};

export type WaterActions = {
  setMode: (m: WaterMode) => void;
  setSize: (ml: number) => void;
  setGoal: (ml: number) => void;
  setRemind: (p: Partial<WaterRemind>) => void;
  /** Adds one drink. Returns it so the caller can offer Undo. */
  add: (ml: number, source?: WaterSource, at?: Ms) => WaterEntry;
  /** Removes the newest live entry of today. Returns it, or null when there is none. */
  undo: () => WaterEntry | null;
  remove: (id: string) => void;
  restore: (id: string) => void;
  /** Moves an entry to another time on the same day. */
  retime: (id: string, at: Ms) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    water: WaterData;
  }
}

/** A fresh install: nothing drunk, no goal chosen yet, reminders every 2 hours from 9 am to 9 pm. */
export const empty = (): WaterData => ({
  mode: 'Bottle', bottle: 1000, glass: 250, goal: DEFAULT_GOAL, goalHistory: [],
  remind: { on: true, start: 540, end: 1260, gapMin: 120 }, entries: [],
});

/** The Water artboard: 1.25 L of 2.5 L so far today, as five drinks. */
export const seed = (at: Ms): WaterData => {
  const today = dayKey(at);
  const mk = (slug: string, ml: number, h: number): WaterEntry => ({
    id: `seed:water:${slug}`, createdAt: at, updatedAt: at, deletedAt: null, ml, at: Math.min(at, atMin(today, h * 60)), day: today, source: 'app',
  });
  return {
    ...empty(), goalHistory: [{ from: '1970-01-01', goalMl: DEFAULT_GOAL }],
    entries: [mk('a', 250, 7), mk('b', 250, 9), mk('c', 250, 11), mk('d', 250, 13), mk('e', 250, 15)],
  };
};

/** v1 kept one running total and a log of today's taps. The sample 1.25 L with an empty log goes. */
export const migrate2 = (old: Raw, ctx: { now: Ms }): Raw => {
  const base = empty();
  const day = typeof old.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(old.day) ? old.day : dayKey(ctx.now);
  const log = Array.isArray(old.log) ? old.log.filter((n): n is number => typeof n === 'number') : [];
  const ml = typeof old.ml === 'number' ? old.ml : 0;
  const parts = log.length ? log : ml > 0 && ml !== 1250 ? [ml] : [];
  const entries = parts.map((n, i): WaterEntry => {
    const t = Math.min(ctx.now, atMin(day, 8 * 60 + i * 30));
    return { id: newId(), createdAt: ctx.now, updatedAt: ctx.now, deletedAt: null, ml: n, at: t, day, source: 'app' };
  });
  const goal = typeof old.goal === 'number' ? old.goal : DEFAULT_GOAL;
  return {
    ...base,
    mode: old.mode === 'Glass' ? 'Glass' : 'Bottle',
    bottle: typeof old.bottle === 'number' ? old.bottle : base.bottle,
    glass: typeof old.glass === 'number' ? old.glass : base.glass,
    goal,
    goalHistory: goal !== DEFAULT_GOAL ? [{ from: '1970-01-01', goalMl: goal }] : [],
    entries,
  } as unknown as Raw;
};

export const useWater = persisted('water', {
  version: 2,
  empty,
  seed,
  migrations: { 2: (old, ctx) => migrate2(isPlain(old) ? old : {}, ctx) },
  actions: (set, get): WaterActions => ({
    setMode: (mode) => set({ mode }),
    setSize: (ml) => set((s) => (s.mode === 'Bottle' ? { bottle: ml } : { glass: ml })),
    setGoal: (ml) => set((s) => {
      const goal = Math.max(500, Math.min(5000, Math.round(ml / 250) * 250));
      const from = dayKey();
      const rest = s.goalHistory.filter((g) => g.from !== from);
      return { goal, goalHistory: [...rest, { from, goalMl: goal }].sort((a, b) => a.from.localeCompare(b.from)) };
    }),
    setRemind: (p) => set((s) => ({ remind: { ...s.remind, ...p } })),
    add: (ml, source = 'app', at = now()) => {
      const rec = create<WaterEntry>({ ml: Math.max(1, Math.round(ml)), at, day: dayKey(at), source }, at);
      set((s) => ({ entries: [...s.entries, rec] }));
      return rec;
    },
    undo: () => {
      const today = dayKey();
      const last = [...get().entries].reverse().find((e) => e.deletedAt === null && e.day === today);
      if (!last) return null;
      set((s) => ({ entries: s.entries.map((e) => (e.id === last.id ? { ...e, deletedAt: now(), updatedAt: now() } : e)) }));
      return last;
    },
    remove: (id) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, deletedAt: now(), updatedAt: now() } : e)) })),
    restore: (id) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, deletedAt: null, updatedAt: now() } : e)) })),
    retime: (id, at) => set((s) => ({ entries: s.entries.map((e) => (e.id === id && dayKey(at) === e.day ? { ...e, at, updatedAt: now() } : e)) })),
  }),
});

/** Millilitres drunk today. Rolls over at local midnight. */
export const useWaterToday = (): number => {
  const day = useDayKey();
  return useWater((s) => s.entries.reduce((n, e) => (e.deletedAt === null && e.day === day ? n + e.ml : n), 0));
};

/** Current container size in ml. */
export const sizeOf = (s: Pick<WaterData, 'mode' | 'bottle' | 'glass'>): number => (s.mode === 'Bottle' ? s.bottle : s.glass);

export { litres } from '@/lib/format';
