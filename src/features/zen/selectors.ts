import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, eachDay, type Day, type DayRange, madeNear } from '@/lib/time';
import { DND_MIN_SECS, zenBest, zenStreak } from './logic';
import './store';

declare module '@/lib/stats' {
  interface StatMap {
    'zen.streak': { arg: void; value: number };
    'zen.best': { arg: void; value: number };
    'zen.minutesToday': { arg: void; value: number };
    /** Days in a range with a minute or more of Zen listened or a session finished. */
    'zen.doneDays': { arg: DayRange; value: Day[] };
    /** Days with a minute or more of Zen heard with Do Not Disturb on. */
    'zen.dndDays': { arg: DayRange; value: Day[] };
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
    id: 'zen.doneDays',
    needs: ['zen'],
    daily: false,
    fn: (s, _at, r) => {
      const secs = new Map<Day, number>();
      for (const l of s.zen.log) if (l.deletedAt === null && madeNear(l.day, l.createdAt)) secs.set(l.day, (secs.get(l.day) ?? 0) + l.secs);
      return eachDay(r).filter((k) => (secs.get(k) ?? 0) >= 60);
    },
  }),
  defineStat({
    id: 'zen.dndDays',
    needs: ['zen'],
    daily: false,
    fn: (s, _at, r) => {
      // A day pays only when one listen ran 5 minutes or more under Do Not Disturb. A day that only carries the flag does not.
      const days = new Set(s.zen.log.filter((l) => l.deletedAt === null && l.dnd && (l.dndMax ?? 0) >= DND_MIN_SECS && madeNear(l.day, l.createdAt)).map((l) => l.day));
      return eachDay(r).filter((k) => days.has(k));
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
