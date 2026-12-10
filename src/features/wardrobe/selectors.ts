import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type DayRange } from '@/lib/time';
import { leastWorn } from './logic';
import { inWash, pieces } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'wardrobe.pieces': { arg: void; value: number };
    'wardrobe.inWash': { arg: void; value: number };
    'wardrobe.leastWorn': { arg: number; value: { id: string; name: string; days: number | null }[] };
    'wardrobe.fitsLogged': { arg: DayRange; value: number };
  }
}

registerStats([
  defineStat({ id: 'wardrobe.pieces', needs: ['wardrobe'], daily: false, fn: (s) => pieces(s.wardrobe.items) }),
  defineStat({ id: 'wardrobe.inWash', needs: ['wardrobe'], fn: (s, at) => live(s.wardrobe.items).filter((i) => inWash(i, dayKey(at))).length }),
  defineStat({ id: 'wardrobe.leastWorn', needs: ['wardrobe'], fn: (s, at, n) => leastWorn(s.wardrobe.items, s.wardrobe.wears, s.wardrobe.fits, n, dayKey(at)) }),
  defineStat({
    id: 'wardrobe.fitsLogged',
    needs: ['wardrobe'],
    daily: false,
    fn: (s, _at, r) => live(s.wardrobe.fits).filter((f) => dayKey(f.at) >= r.from && dayKey(f.at) <= r.to).length,
  }),
]);
