import { madeNear } from '@/features/spark/earn';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, eachDay, weekday, type Day, type DayRange } from '@/lib/time';

import { daysTrained, gymBest, gymStreak, weekStats } from './logic';
import { planDay, type PlanDay } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'gym.week': { arg: void; value: { done: number; planned: number } };
    'gym.streak': { arg: void; value: number };
    'gym.best': { arg: void; value: number };
    'gym.today': { arg: void; value: PlanDay };
    /** Days in a range with a finished workout. */
    'gym.doneDays': { arg: DayRange; value: Day[] };
    'gym.daysIn': { arg: { from: Day; to: Day }; value: number };
  }
}

/** Days the Today modes cover (Sick, Travel). Read loosely: the Today store is another group's. */
const coveredBy = (modeDays: unknown) => (d: Day): boolean => {
  const m = (modeDays as Record<string, string> | undefined)?.[d];
  return m === 'Sick' || m === 'Travel';
};

registerStats([
  defineStat({ id: 'gym.week', needs: ['gym'], fn: (s, at) => (s.gym.days.length ? weekStats(s.gym.sessions, s.gym.days, dayKey(at)) : null) }),
  defineStat({ id: 'gym.streak', needs: ['gym', 'today'], fn: (s, at) => gymStreak(s.gym.sessions, s.gym.days, dayKey(at), coveredBy((s as unknown as { today?: { modeDays?: unknown } }).today?.modeDays)) }),
  defineStat({ id: 'gym.best', needs: ['gym'], fn: (s) => gymBest(s.gym.sessions)?.gainKg ?? null }),
  defineStat({ id: 'gym.today', needs: ['gym'], fn: (s, at) => (s.gym.days.length ? planDay(s.gym.days, weekday(dayKey(at))) : null) }),
  defineStat({
    id: 'gym.doneDays', needs: ['gym'], daily: false,
    fn: (s, _at, r) => { const done = new Set(s.gym.sessions.filter((x) => x.deletedAt === null && x.status === 'done' && madeNear(x.date, x.createdAt)).map((x) => x.date)); return eachDay(r).filter((k) => done.has(k)); },
  }),
  defineStat({ id: 'gym.daysIn', needs: ['gym'], daily: false, fn: (s, _at, r) => daysTrained(s.gym.sessions, r.from, r.to) }),
]);
