import { dayInfo, statusOf } from '@/features/habits/streak';
import { endOf } from '@/features/habits/span';
import { defineStat, registerStats } from '@/lib/stats';
import { addDays, dayKey, minOf } from '@/lib/time';

import { moodOf, type Mood } from './mood';

declare module '@/lib/stats' {
  interface StatMap {
    /** The flame's mood now: blazing, warm, shivering or asleep. */
    'flame.mood': { arg: void; value: Mood };
  }
}

registerStats([
  defineStat({
    id: 'flame.mood',
    needs: ['habits', 'today'],
    fn: (s, at) => {
      const today = dayKey(at);
      const modes = s.today.modeDays ?? {};
      const info = dayInfo(s.habits, today, modes);
      const planned = s.habits.habits.filter((h) => info.planned.includes(h.id));
      const first = planned.reduce<(typeof planned)[number] | null>((a, h) => (a === null || h.time < a.time ? h : a), null);
      const yesterdayMissed = statusOf(s.habits, addDays(today, -1), modes) === 'missed';
      return moodOf({
        min: minOf(at),
        lit: info.state === 'lit',
        planned: info.planned.length,
        done: info.done.length,
        yesterdayMissed,
        firstEnd: first ? endOf(first) : null,
      });
    },
  }),
]);
