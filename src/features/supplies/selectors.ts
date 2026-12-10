import { defineStat, registerStats } from '@/lib/stats';
import { live } from '@/lib/record';
import { dayKey } from '@/lib/time';
import { buysOf, level } from './logic';
import type { Purchase, Seg, Supply } from './store';

/** A supply that is running low. */
export type LowSupply = { supplyId: string; name: string; seg: Seg; pct: number };

declare module '@/lib/stats' {
  interface StatMap {
    'supplies.low': { arg: void; value: LowSupply[] };
  }
}

type Data = { items: Supply[]; purchases: Purchase[] };

registerStats([
  defineStat({
    id: 'supplies.low',
    needs: ['supplies'],
    fn: (s, at) => {
      const d = (s.supplies as Data | undefined) ?? { items: [], purchases: [] };
      const today = dayKey(at);
      return live(d.items)
        .map((i) => ({ i, l: level(i, buysOf(d.purchases, i.id), today) }))
        .filter((x) => x.l.known && x.l.low)
        .sort((a, b) => a.l.exact - b.l.exact || a.i.name.localeCompare(b.i.name))
        .map((x) => ({ supplyId: x.i.id, name: x.i.name, seg: x.i.seg, pct: x.l.pct }));
    },
  }),
]);
