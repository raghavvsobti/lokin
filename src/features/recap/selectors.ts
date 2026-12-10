import './store';
import { defineStat, registerStats } from '@/lib/stats';
import type { DayRange } from '@/lib/time';
import { habitWindow, type HabitWindow } from './gather';
import { latest } from './store';
import { rangeText } from './windows';

declare module '@/lib/stats' {
  interface StatMap {
    'recap.hasNew': { arg: void; value: boolean };
    'recap.habitWindow': { arg: DayRange; value: HabitWindow };
    'recap.latestRange': { arg: void; value: string };
  }
}

registerStats([
  defineStat({ id: 'recap.habitWindow', needs: ['habits'], daily: false, fn: (s, _at, r) => habitWindow(s.habits as never, { startDay: r.from, endDay: r.to }) }),
  defineStat({ id: 'recap.hasNew', needs: ['recap'], daily: false, fn: (s) => s.recap.snapshots.some((x) => x.deletedAt === null && x.seenAt === null) }),
  defineStat({
    id: 'recap.latestRange', needs: ['recap'], daily: false,
    fn: (s) => { const l = latest(s.recap.snapshots); return l ? rangeText(l) : null; },
  }),
]);
