import { defineStat, registerStats } from '@/lib/stats';
import { addDays, dayKey } from '@/lib/time';

import { cupsOn, mgOn } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    'sips.todayCups': { arg: void; value: number };
    'sips.todayMg': { arg: void; value: number };
    'sips.avgMg': { arg: number; value: number };
  }
}

registerStats([
  defineStat({ id: 'sips.todayCups', needs: ['sips'], fn: (s, at) => cupsOn(s.sips.cups, dayKey(at)).length }),
  defineStat({ id: 'sips.todayMg', needs: ['sips'], fn: (s, at) => mgOn(s.sips.cups, dayKey(at)) }),
  defineStat({
    id: 'sips.avgMg', needs: ['sips'],
    fn: (s, at, days) => {
      const today = dayKey(at);
      const totals = Array.from({ length: days }, (_, i) => mgOn(s.sips.cups, addDays(today, -(i + 1)))).filter((n) => n > 0);
      return totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null;
    },
  }),
]);
