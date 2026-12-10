import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, eachDay, type Day, type DayRange } from '@/lib/time';
import { finishedInYear, finishedLastMonth } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'reading.currentPage': { arg: void; value: { page: number; pages: number; title: string } };
    'reading.booksThisYear': { arg: void; value: number };
    'reading.booksLastMonth': { arg: void; value: number };
    'reading.pagesIn': { arg: DayRange; value: number };
    'reading.booksDoneIn': { arg: DayRange; value: number };
    /** Days in the range with pages read. For the recap's active days. */
    'reading.readDays': { arg: DayRange; value: Day[] };
  }
}

registerStats([
  defineStat({
    id: 'reading.currentPage',
    needs: ['reading'],
    daily: false,
    fn: (s) => {
      const b = live(s.reading.books).find((x) => x.status === 'now');
      return b ? { page: b.page, pages: b.pages, title: b.title } : null;
    },
  }),
  defineStat({ id: 'reading.booksThisYear', needs: ['reading'], fn: (s, at) => (live(s.reading.books).length ? finishedInYear(s.reading.books, dayKey(at)) : null) }),
  defineStat({ id: 'reading.booksLastMonth', needs: ['reading'], fn: (s, at) => (live(s.reading.books).length ? finishedLastMonth(s.reading.books, dayKey(at)) : null) }),
  defineStat({
    id: 'reading.readDays',
    needs: ['reading'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const out = [...new Set(live(s.reading.logs).filter((l) => days.has(l.day)).map((l) => l.day))].sort();
      return out.length ? out : null;
    },
  }),
  defineStat({
    id: 'reading.pagesIn',
    needs: ['reading'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const n = live(s.reading.logs).filter((l) => days.has(l.day)).reduce((a, l) => a + (l.toPage - l.fromPage), 0);
      return n || null;
    },
  }),
  defineStat({
    id: 'reading.booksDoneIn',
    needs: ['reading'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const n = live(s.reading.books).filter((b) => b.status === 'done' && b.finishedDay && days.has(b.finishedDay)).length;
      return n || null;
    },
  }),
]);
