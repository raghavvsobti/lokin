import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, minOf } from '@/lib/time';

import { aftercare, type Aftercare } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    /** The morning-after card for today, or null on an ordinary day. */
    'aftercare.today': { arg: void; value: Aftercare };
  }
}

registerStats([
  defineStat({ id: 'aftercare.today', needs: ['checkin', 'glow', 'water'], fn: (s, at) => aftercare(s, dayKey(at), Math.floor(minOf(at) / 60)) }),
]);
