import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

import { usageRun, type UsageRun } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    /** Days in a row Betterish was opened, the best run and the total. */
    'usage.run': { arg: void; value: UsageRun };
  }
}

registerStats([
  defineStat({
    id: 'usage.run',
    needs: ['usage'],
    fn: (s, at) => usageRun(s.usage.days, dayKey(at), s.usage.best, s.usage.total),
  }),
]);
