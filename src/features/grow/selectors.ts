import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type DayRange } from '@/lib/time';
import { hoursOf, learnedIn, skillStreak, totalHours } from './logic';
import './store';

declare module '@/lib/stats' {
  interface StatMap {
    'grow.skillCount': { arg: void; value: number };
    'grow.skillHours': { arg: { skillId: string; range?: DayRange }; value: number };
    'grow.skillStreak': { arg: string; value: number };
    'grow.learnedCount': { arg: DayRange; value: number };
  }
}

registerStats([
  defineStat({
    id: 'grow.skillCount',
    needs: ['grow'],
    daily: false,
    fn: (s) => s.grow.skills.filter((k) => k.deletedAt === null).length,
  }),
  defineStat({
    id: 'grow.skillHours',
    needs: ['grow'],
    daily: false,
    fn: (s, _at, arg) => {
      if (arg.range) return hoursOf(s.grow.logs, arg.skillId, arg.range);
      const skill = s.grow.skills.find((k) => k.id === arg.skillId);
      return skill ? totalHours(skill, s.grow.logs) : hoursOf(s.grow.logs, arg.skillId);
    },
  }),
  defineStat({
    id: 'grow.skillStreak',
    needs: ['grow'],
    fn: (s, at, skillId) => skillStreak(s.grow.logs, skillId, dayKey(at)).streak,
  }),
  defineStat({
    id: 'grow.learnedCount',
    needs: ['grow'],
    daily: false,
    fn: (s, _at, range) => learnedIn(s.grow.topics, range),
  }),
]);
