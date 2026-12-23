import { defineStat, registerStats } from '@/lib/stats';
import { addDays, dayKey, monthRange } from '@/lib/time';
import { flameDays, onTimeDay, stepsDoneByDay, tickCounts, ticksByDay, tickTimes, type FlameDays, type TickCount, type TickTime } from './earnData';
import { planRows, type PlanRow } from './dayPlan';
import { dayInfo, habitRate, replay, habitStreak, isDone, litDays, mainBest, mainStreak, monthScore } from './streak';

declare module '@/lib/stats' {
  interface StatMap {
    'habits.doneToday': { arg: void; value: number };
    'habits.plannedToday': { arg: void; value: number };
    'habits.mainStreak': { arg: void; value: number };
    'habits.bestStreak': { arg: void; value: number };
    'habits.streak': { arg: string; value: number };
    'habits.monthScore': { arg: { habitId: string; month: import('@/lib/time').Day }; value: number };
    'habits.rate': { arg: import('@/lib/time').DayRange; value: number };
    'habits.litDays': { arg: import('@/lib/time').DayRange; value: import('@/lib/time').Day[] };
    /** Habits ticked on each day of a range. Days with none are left out. */
    'habits.ticksByDay': { arg: import('@/lib/time').DayRange; value: Record<import('@/lib/time').Day, number> };
    /** The main flame on each day of a range, and the run it had before. Spark reads it. */
    'habits.flameDays': { arg: import('@/lib/time').DayRange; value: FlameDays };
    /** Stops with every step ticked on each day of a range. */
    'habits.stepsDoneByDay': { arg: import('@/lib/time').DayRange; value: Record<import('@/lib/time').Day, number> };
    /** When each tick was made on its own day, and whether it was on time. Spark reads it. */
    'habits.tickTimes': { arg: import('@/lib/time').DayRange; value: Record<import('@/lib/time').Day, TickTime[]> };
    /** Planned days and ticked days for each habit over a range. The weekly bounty reads it. */
    'habits.tickCounts': { arg: import('@/lib/time').DayRange; value: TickCount[] };
    /** Habits that count on a day and how many were ticked on time. */
    'habits.onTimeDay': { arg: import('@/lib/time').Day; value: { planned: number; onTime: number } };
    /** The longest and the current run of lit days, for the badges. */
    'habits.sparkRuns': { arg: void; value: { best: number; current: number } };
    /** Freezes in hand now: earned by lit days, and bought in the Spark shop. */
    'habits.freezes': { arg: void; value: { earned: number; bought: number } };
    /** Freezes made from freeze shards. */
    'habits.shardFreezes': { arg: void; value: number };
    /** Every habit as a day sees it: must, optional or off, and why. Flick reads it. */
    'habits.dayPlan': { arg: import('@/lib/time').Day; value: PlanRow[] };
    'habits.count': { arg: void; value: number };
    'habits.onDate': { arg: { day: import('@/lib/time').Day; habit: string }; value: boolean };
  }
}

const NEEDS = ['habits', 'today'] as const;
const modes = (s: { today: { modeDays: Record<string, never> } }) => s.today.modeDays;

registerStats([
  defineStat({ id: 'habits.doneToday', needs: NEEDS, fn: (s, at) => dayInfo(s.habits, dayKey(at), modes(s as never)).done.length }),
  defineStat({ id: 'habits.plannedToday', needs: NEEDS, fn: (s, at) => dayInfo(s.habits, dayKey(at), modes(s as never)).planned.length }),
  defineStat({ id: 'habits.mainStreak', needs: NEEDS, fn: (s, at) => mainStreak(s.habits, modes(s as never), dayKey(at)).n }),
  defineStat({ id: 'habits.bestStreak', needs: NEEDS, fn: (s, at) => mainBest(s.habits, modes(s as never), dayKey(at)) }),
  defineStat({
    id: 'habits.streak', needs: NEEDS,
    fn: (s, at, id) => { const h = s.habits.habits.find((x) => x.id === id); return h ? habitStreak(s.habits, h, modes(s as never), dayKey(at)) : null; },
  }),
  defineStat({
    id: 'habits.monthScore', needs: NEEDS,
    fn: (s, at, a) => {
      const h = s.habits.habits.find((x) => x.id === a.habitId);
      if (!h) return null;
      const r = monthRange(a.month);
      // The month's score counts only up to the end of that month (or today).
      return monthScore(s.habits, h, modes(s as never), r.to < dayKey(at) ? addDays(r.to, 1) : dayKey(at)).pct;
    },
  }),
  defineStat({ id: 'habits.rate', needs: NEEDS, fn: (s, at, r) => habitRate(s.habits, r, modes(s as never), dayKey(at)) }),
  defineStat({ id: 'habits.litDays', needs: NEEDS, fn: (s, at, r) => litDays(s.habits, r, modes(s as never), dayKey(at)) }),
  defineStat({ id: 'habits.ticksByDay', needs: ['habits'], daily: false, fn: (s, _at, r) => ticksByDay(s.habits, r) }),
  defineStat({ id: 'habits.tickTimes', needs: ['habits'], daily: false, fn: (s, _at, r) => tickTimes(s.habits, r) }),
  defineStat({ id: 'habits.tickCounts', needs: ['habits'], daily: false, fn: (s, _at, r) => tickCounts(s.habits, r) }),
  defineStat({ id: 'habits.onTimeDay', needs: NEEDS, daily: false, fn: (s, _at, k) => onTimeDay(s.habits, k, modes(s as never)) }),
  defineStat({ id: 'habits.sparkRuns', needs: NEEDS, fn: (s, at) => ({ best: mainBest(s.habits, modes(s as never), dayKey(at)), current: mainStreak(s.habits, modes(s as never), dayKey(at)).n }) }),
  defineStat({ id: 'habits.flameDays', needs: NEEDS, fn: (s, at, r) => flameDays(s.habits, r, modes(s as never), dayKey(at)) }),
  defineStat({ id: 'habits.stepsDoneByDay', needs: ['stops'], daily: false, fn: (s, _at, r) => stepsDoneByDay(s.stops, r) }),
  defineStat({ id: 'habits.shardFreezes', needs: ['habits'], daily: false, fn: (s) => (s.habits.boughtFreezes ?? []).filter((b) => b.deletedAt === null && b.kind === 'shard').length }),
  defineStat({ id: 'habits.freezes', needs: ['habits'], daily: false, fn: (s) => { const r = replay(s.habits.snapshots, s.habits.boughtFreezes); return { earned: r.earned, bought: r.bought }; } }),
  defineStat({ id: 'habits.dayPlan', needs: NEEDS, fn: (s, _at, k) => planRows(s.habits, k, modes(s as never)) }),
  defineStat({ id: 'habits.count', needs: ['habits'], fn: (s) => s.habits.habits.length }),
  defineStat({ id: 'habits.onDate', needs: ['habits'], fn: (s, _at, a) => isDone(s.habits, a.habit, a.day) }),
]);
