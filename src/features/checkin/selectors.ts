import { defineStat, registerStats } from '@/lib/stats';
import type { Day, DayRange } from '@/lib/time';

import { answered, questionsFor } from './logic';
import './store';

declare module '@/lib/stats' {
  interface StatMap {
    /** Days in a range when every check-in question was answered. */
    'checkin.fullDays': { arg: DayRange; value: Day[] };
  }
}

registerStats([
  defineStat({
    id: 'checkin.fullDays',
    needs: ['checkin'],
    daily: false,
    fn: (s, _at, r) => s.checkin.days.filter((d) => d.day >= r.from && d.day <= r.to && questionsFor(false).every((q) => answered(d, q.id))).map((d) => d.day).sort(),
  }),
]);
