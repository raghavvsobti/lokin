import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

import { doneOn, isSkipped } from '../habits/streak';
import { gymDoneToday, pending, zenDoneToday, type Pending } from './logic';
import { linkOf } from '../habits/span';
import './store';

declare module '@/lib/stats' {
  interface StatMap {
    /** Habits linked to Zen mode or the gym whose linked thing happened today and that are not ticked yet. */
    'links.pending': { arg: void; value: Pending[] };
  }
}

registerStats([
  defineStat({
    id: 'links.pending',
    needs: ['habits', 'today', 'zen', 'gym', 'links'],
    fn: (s, at) => {
      // A screen rendered alone may not have loaded every store. Nothing to ask then.
      if (!s.habits || !s.today || !s.zen || !s.gym || !s.links) return null;
      const day = dayKey(at);
      const skipped = new Set(s.habits.habits.filter((h) => isSkipped(s.habits, h.id, day)).map((h) => h.id));
      const list = pending(
        s.habits.habits, doneOn(s.habits, day), day, s.today.modeDays,
        { zenDoneToday: zenDoneToday(s.zen.log, s.links.zenEndedOn, day), gymDoneToday: gymDoneToday(s.gym.sessions, day) },
        s.links.asked[day] ?? [], skipped,
      );
      return list.length === 0 ? null : list.map((h) => ({ id: h.id, name: h.name, link: linkOf(h)! }));
    },
  }),
]);
