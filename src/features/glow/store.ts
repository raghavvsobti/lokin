import { addDays, dayKey } from '@/features/glow/dates';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export type MealPlace = 'Eating in' | 'Eating out' | 'Other';
export const MEAL_PLACES: MealPlace[] = ['Eating in', 'Eating out', 'Other'];
export type MealSlot = 'Breakfast' | 'Lunch' | 'Snacks' | 'Dinner';

/** The meal card on Glow shows the slot for the time of day. */
export function slotNow(d = new Date()): { slot: MealSlot; time: string } {
  const h = d.getHours();
  if (h < 11) return { slot: 'Breakfast', time: '8:30 am' };
  if (h < 16) return { slot: 'Lunch', time: '1:30 pm' };
  if (h < 19) return { slot: 'Snacks', time: '5:00 pm' };
  return { slot: 'Dinner', time: '8:30 pm' };
}

export type Meal = { day: string; slot: MealSlot; place: MealPlace; food: string };

export type Sickness = { id: string; what: string; start: string; end?: string; note: string };

export type CardKey = 'blood' | 'allergies' | 'conditions' | 'first' | 'second' | 'doctor';

/** One night of sleep (minutes) and one day of steps, keyed by day. */
export type BodyDay = { day: string; sleep: number; steps: number };

type GlowData = {
  meals: Meal[];
  sick: Sickness[];
  card: Record<CardKey, string>;
  body: BodyDay[];
};
type GlowActions = {
  setMeal: (slot: MealSlot, p: Partial<Pick<Meal, 'place' | 'food'>>) => void;
  startSick: (what: string) => void;
  updateSick: (id: string, p: Partial<Sickness>) => void;
  endSick: (id: string) => void;
  setCard: (k: CardKey, v: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    glow: GlowData;
  }
}

/** A fresh install: no meals, no sick days, an empty health card. */
export const empty = (): GlowData => ({
  meals: [],
  sick: [],
  card: { blood: '', allergies: '', conditions: '', first: '', second: '', doctor: '' },
  body: [],
});

/**
 * Sample meal, sick days, and sleep and steps. Health Connect is not installed in this build, so
 * Recharge reads these seeded days (last 7 nights, today's steps).
 */
export const seed = (): GlowData => {
  const now = new Date();
  const ago = (n: number) => dayKey(addDays(now, -n));
  const SLEEP = [390, 432, 360, 450, 348, 480, 468];
  return {
    meals: [{ day: ago(0), slot: 'Lunch', place: 'Eating in', food: 'Dal, rice, bhindi, curd' }],
    sick: [
      { id: 'cold', what: 'Cold', start: '2026-10-12', end: '2026-10-15', note: 'Rest and steam helped' },
      { id: 'fever', what: 'Fever', start: '2026-07-08', end: '2026-07-10', note: 'Saw Dr Mehta' },
    ],
    card: { blood: '', allergies: '', conditions: '', first: '', second: '', doctor: '' },
    body: SLEEP.map((sleep, i) => ({ day: ago(7 - i), sleep, steps: 5000 + i * 431 })).concat([{ day: ago(0), sleep: 432, steps: 6240 }]),
  };
};

export const useGlow = persisted('glow', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): GlowActions => ({
    setMeal: (slot, p) => set((s) => {
      const day = dayKey();
      const has = s.meals.some((m) => m.day === day && m.slot === slot);
      const meals = has
        ? s.meals.map((m) => (m.day === day && m.slot === slot ? { ...m, ...p } : m))
        : [...s.meals.slice(-40), { day, slot, place: 'Eating in' as MealPlace, food: '', ...p }];
      return { meals };
    }),
    startSick: (what) => set((s) => ({ sick: [{ id: uid(), what, start: dayKey(), note: '' }, ...s.sick] })),
    updateSick: (id, p) => set((s) => ({ sick: s.sick.map((x) => (x.id === id ? { ...x, ...p } : x)) })),
    endSick: (id) => set((s) => ({ sick: s.sick.map((x) => (x.id === id ? { ...x, end: dayKey() } : x)) })),
    setCard: (k, v) => set((s) => ({ card: { ...s.card, [k]: v } })),
  }),
});

export const activeSick = (list: Sickness[]) => list.find((x) => !x.end);
