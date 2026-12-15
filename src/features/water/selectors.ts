import { madeNear } from '@/features/spark/earn';
import { defineStat, registerStats } from '@/lib/stats';
import { formatTime } from '@/lib/format';
import { dayKey, eachDay, type Day, type DayRange } from '@/lib/time';

import { avgMl, goalOn, goalOr, reminderLine, waterOn } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    'water.todayMl': { arg: void; value: number };
    'water.goalMl': { arg: void; value: number };
    'water.avgMl': { arg: number; value: number };
    /** Days in a range when the drinks reached that day's goal. */
    'water.goalDays': { arg: DayRange; value: Day[] };
    'water.reminderLine': { arg: void; value: string };
  }
}

registerStats([
  defineStat({ id: 'water.todayMl', needs: ['water'], fn: (s, at) => waterOn(s.water.entries, dayKey(at)) }),
  defineStat({ id: 'water.goalMl', needs: ['water'], fn: (s, at) => goalOn(s.water.goalHistory, dayKey(at)) }),
  defineStat({ id: 'water.avgMl', needs: ['water'], fn: (s, at, days) => avgMl(s.water.entries, dayKey(at), days) }),
  defineStat({
    id: 'water.goalDays', needs: ['water'], daily: false,
    fn: (s, _at, r) => {
      // Index the drinks by day once, so a year of days is one pass over the entries. Backdated drinks do not earn Spark.
      const ml = new Map<Day, number>();
      for (const e of s.water.entries) if (e.deletedAt === null && madeNear(e.day, e.createdAt)) ml.set(e.day, (ml.get(e.day) ?? 0) + e.ml);
      return eachDay(r).filter((k) => { const n = ml.get(k) ?? 0; return n > 0 && n >= goalOr(s.water.goalHistory, k); });
    },
  }),
  defineStat({ id: 'water.reminderLine', needs: ['water'], daily: false, fn: (s) => (s.water.remind.on ? reminderLine(s.water.remind, formatTime) : null) }),
]);
