import './store';
import { defineStat, registerStats } from '@/lib/stats';
import type { DayRange } from '@/lib/time';
import { habitWindow, mealsFrom, moodFrom, sleepFrom, stepsFrom, waterFrom, type HabitWindow, type MealsIn, type SleepIn } from './gather';
import { latest } from './store';
import { rangeText } from './windows';

declare module '@/lib/stats' {
  interface StatMap {
    'recap.hasNew': { arg: void; value: boolean };
    'recap.habitWindow': { arg: DayRange; value: HabitWindow };
    /** Numbers other groups own, read from their snapshots so recap code never imports their stores (D10). */
    'recap.sleepIn': { arg: DayRange; value: SleepIn };
    'recap.stepsIn': { arg: DayRange; value: { avg: number; days: number } };
    'recap.waterIn': { arg: DayRange; value: { avgMl: number | null; goalMl: number | null } };
    'recap.mealsIn': { arg: DayRange; value: MealsIn };
    'recap.moodIn': { arg: DayRange; value: { logged: number; lows: number } };
    'recap.latestRange': { arg: void; value: string };
  }
}

registerStats([
  defineStat({ id: 'recap.habitWindow', needs: ['habits'], daily: false, fn: (s, _at, r) => habitWindow(s.habits as never, { startDay: r.from, endDay: r.to }) }),
  defineStat({ id: 'recap.sleepIn', needs: ['glow'], daily: false, fn: (s, _at, r) => sleepFrom(s.glow?.body, r) }),
  defineStat({ id: 'recap.stepsIn', needs: ['glow'], daily: false, fn: (s, _at, r) => stepsFrom(s.glow?.body, r) }),
  defineStat({ id: 'recap.waterIn', needs: ['water'], daily: false, fn: (s, _at, r) => waterFrom(s.water, r) }),
  defineStat({ id: 'recap.mealsIn', needs: ['checkin'], daily: false, fn: (s, _at, r) => mealsFrom(s.checkin?.days, r) }),
  defineStat({ id: 'recap.moodIn', needs: ['journal'], daily: false, fn: (s, _at, r) => moodFrom(s.journal?.entries, r) }),
  defineStat({ id: 'recap.hasNew', needs: ['recap'], daily: false, fn: (s) => s.recap.snapshots.some((x) => x.deletedAt === null && x.seenAt === null) }),
  defineStat({
    id: 'recap.latestRange', needs: ['recap'], daily: false,
    fn: (s) => { const l = latest(s.recap.snapshots); return l ? rangeText(l) : null; },
  }),
]);
