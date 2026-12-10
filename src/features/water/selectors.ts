import { defineStat, registerStats } from '@/lib/stats';
import { formatTime } from '@/lib/format';
import { dayKey } from '@/lib/time';

import { avgMl, goalOn, reminderLine, waterOn } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    'water.todayMl': { arg: void; value: number };
    'water.goalMl': { arg: void; value: number };
    'water.avgMl': { arg: number; value: number };
    'water.reminderLine': { arg: void; value: string };
  }
}

registerStats([
  defineStat({ id: 'water.todayMl', needs: ['water'], fn: (s, at) => waterOn(s.water.entries, dayKey(at)) }),
  defineStat({ id: 'water.goalMl', needs: ['water'], fn: (s, at) => goalOn(s.water.goalHistory, dayKey(at)) }),
  defineStat({ id: 'water.avgMl', needs: ['water'], fn: (s, at, days) => avgMl(s.water.entries, dayKey(at), days) }),
  defineStat({ id: 'water.reminderLine', needs: ['water'], daily: false, fn: (s) => (s.water.remind.on ? reminderLine(s.water.remind, formatTime) : null) }),
]);
