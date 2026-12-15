import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, eachDay, type Day, type DayRange, madeNear } from '@/lib/time';
import { dueWords, lockedIn } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'words.due': { arg: void; value: number };
    'words.bankCount': { arg: void; value: number };
    'words.lockedIn': { arg: void; value: number };
    'words.firstToday': { arg: void; value: string };
    /** Days in a range when a word of that day's drop was played: known, new or saved. Sample drops do not count. */
    'words.playedDays': { arg: DayRange; value: Day[] };
    'words.reviewedIn': { arg: DayRange; value: number };
  }
}

registerStats([
  defineStat({ id: 'words.due', needs: ['words'], fn: (s, at) => (live(s.words.bank).length ? dueWords(s.words.bank, dayKey(at)).length : null) }),
  defineStat({ id: 'words.bankCount', needs: ['words'], daily: false, fn: (s) => live(s.words.bank).length || null }),
  defineStat({ id: 'words.lockedIn', needs: ['words'], daily: false, fn: (s) => (live(s.words.bank).length ? live(s.words.bank).filter(lockedIn).length : null) }),
  defineStat({
    id: 'words.firstToday',
    needs: ['words'],
    fn: (s, at) => live(s.words.drops).find((d) => d.day === dayKey(at))?.words[0]?.word ?? null,
  }),
  defineStat({
    id: 'words.playedDays',
    needs: ['words'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      return [...new Set(live(s.words.drops).filter((x) => days.has(x.day) && !x.id.startsWith('seed:') && madeNear(x.day, x.createdAt) && x.words.some((w) => w.handled !== null)).map((x) => x.day))].sort();
    },
  }),
  defineStat({
    id: 'words.reviewedIn',
    needs: ['words'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const n = live(s.words.reviews).filter((x) => days.has(x.day)).length;
      return n || null;
    },
  }),
]);
