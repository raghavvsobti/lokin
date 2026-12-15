import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type Day } from '@/lib/time';

import { quitDays } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    /** Days that count as clean in Quit mode. For Spark only: it is the one number this feature shares. */
    'private.quitDays': { arg: void; value: Day[] };
  }
}

registerStats([
  defineStat({ id: 'private.quitDays', needs: ['private'], fn: (s, at) => quitDays(s.private, dayKey(at)) }),
]);
