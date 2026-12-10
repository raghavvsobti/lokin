import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

import { nextVisit } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    'salon.next': { arg: void; value: { inDays: number; lastDay: string } };
  }
}

registerStats([
  defineStat({
    id: 'salon.next', needs: ['salon'],
    fn: (s, at) => {
      const n = nextVisit(s.salon.visits, dayKey(at));
      return n ? { inDays: n.inDays, lastDay: n.last.date } : null;
    },
  }),
]);
