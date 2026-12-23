import { persisted } from '@/lib/store';
import { addDays, atMin, dayKey, now, type Day, type Ms } from '@/lib/time';

import { blankDay, type CheckinCfg, type DayLog, type Drinks, type Food, type Groom, type Meal, type MealLog } from './logic';

export type CheckinData = CheckinCfg & {
  days: DayLog[];
  /** A party from before Betterish, typed in by hand. */
  partyBefore: Day | null;
};

export type CheckinActions = {
  answerMeal: (day: Day, meal: Meal, a: { what: string; food: Food | null; skipped: boolean }) => void;
  clearMeal: (day: Day, meal: Meal) => void;
  answerDrinks: (day: Day, v: Drinks | null) => void;
  answerGroom: (day: Day, v: Groom[] | null) => void;
  /** Mark the meds question answered for a day, or open it again. */
  answerMeds: (day: Day, v: boolean | null) => void;
  setCfg: (p: Partial<CheckinCfg>) => void;
  setPartyBefore: (d: Day | null) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    checkin: CheckinData;
  }
}

/** About four months of answers. Older days drop off. */
const KEEP_DAYS = 120;

/** A fresh install asks from 10 am to 10 pm, every 3 hours. */
export const empty = (): CheckinData => ({ on: true, start: 600, end: 1320, gapMin: 180, days: [], partyBefore: null });

/** Sample week: mostly home food, one junk dinner, a party last Saturday-ish, today half answered. */
export const seed = (at: Ms): CheckinData => {
  const today = dayKey(at);
  const meal = (day: Day, what: string, food: Food | null, h: number, skipped = false): MealLog => ({ what, food, skipped, at: Math.min(at, atMin(day, h * 60)) });
  const day = (n: number, p: Partial<DayLog>): DayLog => ({ ...blankDay(addDays(today, -n)), ...p });
  const d = (n: number) => addDays(today, -n);
  return {
    ...empty(),
    days: [
      day(6, { drinks: 'None', groom: [], meals: { breakfast: meal(d(6), 'Poha and chai', 'Healthy', 9), lunch: meal(d(6), 'Dal, rice, sabzi', 'Healthy', 14), dinner: meal(d(6), 'Paneer tikka', 'Okay', 21) } }),
      day(5, { drinks: 'None', groom: [], meals: { breakfast: meal(d(5), '', null, 9, true), lunch: meal(d(5), 'Chicken biryani', 'Okay', 14), dinner: meal(d(5), 'Pizza with the team', 'Junk', 22) } }),
      day(4, { drinks: 'A few', groom: [], meals: { breakfast: meal(d(4), 'Eggs and toast', 'Healthy', 9), lunch: meal(d(4), 'Salad bowl', 'Healthy', 13), dinner: meal(d(4), 'Burger and fries', 'Junk', 23) } }),
      day(3, { drinks: 'Party', groom: ['Haircut', 'Beard trim'], meals: { breakfast: meal(d(3), '', null, 11, true), lunch: meal(d(3), 'Chole bhature', 'Junk', 14), dinner: meal(d(3), 'Khichdi', 'Healthy', 21) } }),
      day(2, { drinks: 'None', groom: [], meals: { breakfast: meal(d(2), 'Oats with banana', 'Healthy', 9), lunch: meal(d(2), 'Rajma chawal', 'Healthy', 14), dinner: meal(d(2), 'Grilled fish', 'Healthy', 21) } }),
      day(1, { drinks: 'None', groom: [], meals: { breakfast: meal(d(1), 'Idli sambar', 'Healthy', 9), lunch: meal(d(1), 'Thali', 'Okay', 14), dinner: meal(d(1), 'Momos', 'Junk', 21) } }),
      day(0, { drinks: 'None', meals: { breakfast: meal(today, 'Poha and chai', 'Healthy', 9) } }),
    ],
  };
};

const trim = (days: DayLog[]): DayLog[] => {
  const from = addDays(dayKey(), -KEEP_DAYS);
  return days.filter((d) => d.day >= from).sort((a, b) => a.day.localeCompare(b.day));
};

export const useCheckin = persisted('checkin', {
  version: 2,
  empty,
  seed,
  actions: (set): CheckinActions => {
    const edit = (day: Day, f: (d: DayLog) => DayLog) => set((s) => {
      const cur = s.days.find((d) => d.day === day) ?? blankDay(day);
      return { days: trim([...s.days.filter((d) => d.day !== day), f(cur)]) };
    });
    return {
      answerMeal: (day, meal, a) => edit(day, (d) => ({ ...d, meals: { ...d.meals, [meal]: { what: a.what.trim(), food: a.skipped ? null : a.food, skipped: a.skipped, at: now() } } })),
      clearMeal: (day, meal) => edit(day, (d) => {
        const meals = { ...d.meals };
        delete meals[meal];
        return { ...d, meals };
      }),
      answerDrinks: (day, drinks) => edit(day, (d) => ({ ...d, drinks })),
      answerGroom: (day, groom) => edit(day, (d) => ({ ...d, groom })),
      answerMeds: (day, meds) => edit(day, (d) => ({ ...d, meds })),
      setCfg: (p) => set((s) => {
        const next = { on: s.on, start: s.start, end: s.end, gapMin: s.gapMin, ...p };
        return { ...next, gapMin: Math.max(60, Math.min(360, next.gapMin)) };
      }),
      setPartyBefore: (partyBefore) => set({ partyBefore }),
    };
  },
});
