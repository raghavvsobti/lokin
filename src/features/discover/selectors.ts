import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type Day, type DayRange } from '@/lib/time';

declare module '@/lib/stats' {
  interface StatMap {
    /** The ids of the places a person switched off. Other features read this to hide their rows. */
    'discover.off': { arg: void; value: readonly string[] };
    /** Places opened for the first time on each day of a range. Spark pays 10 for each. Sample data never counts. */
    'discover.firstVisits': { arg: DayRange; value: Record<Day, number> };
  }
}

registerStats([
  defineStat({ id: 'discover.off', needs: ['discover'], fn: (s) => s.discover.off }),
  defineStat({
    id: 'discover.firstVisits',
    needs: ['discover'],
    daily: false,
    fn: (s, _at, r) => {
      const out: Record<Day, number> = {};
      for (const at of Object.values(s.discover.first ?? {})) {
        if (at <= 0) continue;
        const k = dayKey(at);
        if (k >= r.from && k <= r.to) out[k] = (out[k] ?? 0) + 1;
      }
      return out;
    },
  }),
]);
