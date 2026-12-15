import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type Day, type DayRange } from '@/lib/time';

import './store';

declare module '@/lib/stats' {
  interface StatMap {
    /** Stories saved on each day of a range. */
    'stories.savedByDay': { arg: DayRange; value: Record<Day, number> };
  }
}

registerStats([
  defineStat({
    id: 'stories.savedByDay',
    needs: ['stories'],
    daily: false,
    fn: (s, _at, r) => {
      const out: Record<Day, number> = {};
      for (const m of live(s.stories.stories)) {
        const k = dayKey(m.createdAt);
        if (k >= r.from && k <= r.to) out[k] = (out[k] ?? 0) + 1;
      }
      return out;
    },
  }),
]);
