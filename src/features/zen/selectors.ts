import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { zenBest, zenStreak } from './logic';
import './store';

declare module '@/lib/stats' {
  interface StatMap {
    'zen.streak': { arg: void; value: number };
    'zen.best': { arg: void; value: number };
    'zen.minutesToday': { arg: void; value: number };
    'zen.sessionCount': { arg: void; value: number };
  }
}

registerStats([
  defineStat({
    id: 'zen.streak',
    needs: ['zen'],
    fn: (s, at) => (s.zen.log.length === 0 ? null : zenStreak(s.zen.log, s.zen.baseGoalMin, s.zen.goalHistory, dayKey(at))),
  }),
  defineStat({
    id: 'zen.best',
    needs: ['zen'],
    daily: false,
    fn: (s) => (s.zen.log.length === 0 ? null : zenBest(s.zen.log, s.zen.baseGoalMin, s.zen.goalHistory)),
  }),
  defineStat({
    id: 'zen.minutesToday',
    needs: ['zen'],
    fn: (s, at) => {
      const day = dayKey(at);
      const secs = s.zen.log.filter((l) => l.deletedAt === null && l.day === day).reduce((n, l) => n + l.secs, 0);
      return secs === 0 ? null : Math.floor(secs / 60);
    },
  }),
  defineStat({
    id: 'zen.sessionCount',
    needs: ['zen'],
    daily: false,
    fn: (s) => {
      const n = s.zen.sessions.filter((x) => x.deletedAt === null).length;
      return n === 0 ? null : n;
    },
  }),
]);
