import { dayKey } from '@/features/glow/dates';
import { dropSeedStep, persisted } from '@/lib/store';

export type WaterMode = 'Bottle' | 'Glass';

/** SCOPE Rules > Water: bottle 0.5 to 2 L, glass 150 to 400 ml, goal in 0.25 L steps. */
export const BOTTLE_SIZES = [500, 750, 1000, 1500, 2000];
export const GLASS_SIZES = [150, 200, 250, 300, 400];

type WaterData = {
  mode: WaterMode;
  bottle: number;
  glass: number;
  goal: number;
  /** Day the count below belongs to. A new day starts at 0. */
  day: string;
  ml: number;
  /** Each tap today, so Undo removes the last one. */
  log: number[];
};
type WaterActions = {
  setMode: (m: WaterMode) => void;
  setSize: (ml: number) => void;
  setGoal: (ml: number) => void;
  add: (ml: number) => void;
  undo: () => void;
};
type Water = WaterData & WaterActions;

declare module '@/lib/store' {
  interface StoreDataMap {
    water: WaterData;
  }
}

/** A fresh install: nothing drunk. */
export const empty = (): WaterData => ({ mode: 'Bottle', bottle: 1000, glass: 250, goal: 2500, day: '', ml: 0, log: [] });

/** The Water artboard: 1.25 L of 2.5 L so far today. */
export const seed = (): WaterData => ({ mode: 'Bottle', bottle: 1000, glass: 250, goal: 2500, day: dayKey(), ml: 1250, log: [] });

export const useWater = persisted('water', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): WaterActions => ({
    setMode: (mode) => set({ mode }),
    setSize: (v) => set((s) => (s.mode === 'Bottle' ? { bottle: v } : { glass: v })),
    setGoal: (goal) => set({ goal: Math.max(500, Math.min(5000, Math.round(goal / 250) * 250)) }),
    add: (amount) => set((s) => {
      const fresh = s.day !== dayKey();
      return { day: dayKey(), ml: (fresh ? 0 : s.ml) + amount, log: [...(fresh ? [] : s.log), amount] };
    }),
    undo: () => set((s) => {
      if (s.day !== dayKey() || !s.log.length) return {};
      const last = s.log[s.log.length - 1];
      return { ml: Math.max(0, s.ml - last), log: s.log.slice(0, -1) };
    }),
  }),
});

/** Millilitres drunk today (0 after midnight until the first tap). */
export const useWaterToday = () => useWater((s) => (s.day === dayKey() ? s.ml : 0));

/** 1250 -> '1.25 L' */
export const litres = (ml: number) => `${Math.round(ml / 10) / 100} L`;

/** Current container size in ml. */
export const sizeOf = (s: Pick<Water, 'mode' | 'bottle' | 'glass'>) => (s.mode === 'Bottle' ? s.bottle : s.glass);
