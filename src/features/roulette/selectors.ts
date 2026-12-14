import { daysSinceCall } from '@/features/squad/logic';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

import type { Candidate } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    /** Everyone in the squad with how long since you spoke. */
    'roulette.pool': { arg: void; value: Candidate[] };
  }
}

registerStats([
  defineStat({
    id: 'roulette.pool', needs: ['squad'],
    fn: (s, at) => s.squad.people.filter((p) => p.deletedAt === null).map((p) => ({ id: p.id, name: p.name, rel: p.rel, days: daysSinceCall(s.squad.calls, p.id, dayKey(at)) })),
  }),
]);
