import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type Day, type DayRange } from '@/lib/time';

import './store';

declare module '@/lib/stats' {
  interface StatMap {
    /** Memories saved on each day of a range (the day they were written, not the day they are about). */
    'memories.savedByDay': { arg: DayRange; value: Record<Day, number> };
  }
}

registerStats([
  defineStat({
    id: 'memories.savedByDay',
    needs: ['memories'],
    daily: false,
    fn: (s, _at, r) => {
      const out: Record<Day, number> = {};
      for (const m of live(s.memories.memories)) {
        const k = dayKey(m.createdAt);
        if (k >= r.from && k <= r.to) out[k] = (out[k] ?? 0) + 1;
      }
      return out;
    },
  }),
]);
