import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, weekday, type Day } from '@/lib/time';

import { daysTrained, gymBest, gymStreak, weekStats } from './logic';
import { planDay, type PlanDay } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'gym.week': { arg: void; value: { done: number; planned: number } };
    'gym.streak': { arg: void; value: number };
    'gym.best': { arg: void; value: number };
    'gym.today': { arg: void; value: PlanDay };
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
  defineStat({ id: 'gym.daysIn', needs: ['gym'], daily: false, fn: (s, _at, r) => daysTrained(s.gym.sessions, r.from, r.to) }),
]);
