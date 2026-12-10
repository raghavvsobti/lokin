import { isV3 } from '@/features/learn-shape';
import { seedId } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { now, addDays, dayKey, parseDay, type Day, type Min, type Ms } from '@/lib/time';
import { migrateReadingV3 } from './migrate';

export type BookStatus = 'now' | 'next' | 'done';

export type Book = BaseRecord & {
  title: string;
  pages: number;
  page: number;
  status: BookStatus;
  startedDay: Day | null;
  finishedDay: Day | null;
  finishByDay: Day | null;
  /** A deadline typed as words before v3. */
  legacyFinishBy?: string;
  nudge: { min: Min } | null;
  /** A small line under a Next up book ("Part two"). */
  note: string;
};

export type ReadLog = BaseRecord & { bookId: string; day: Day; fromPage: number; toPage: number };

export type ReadingData = { books: Book[]; logs: ReadLog[]; prefs: { yearGoal: number } };

declare module '@/lib/store' {
  interface StoreDataMap {
    reading: ReadingData;
  }
}

export const MAX_PAGES = 5000;

/** A fresh install: no books, a goal of 12 a year. */
export const empty = (): ReadingData => ({ books: [], logs: [], prefs: { yearGoal: 12 } });

/** The Reading artboard: one in progress, two waiting, nine finished (two last month). */
export const seed = (at: Ms): ReadingData => {
  const today = dayKey(at);
  const { y, m } = parseDay(today);
  const monthStart = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
  const lastMonth = addDays(monthStart, -10);
  const base = { startedDay: null, finishedDay: null, finishByDay: null, nudge: null };
  const done = (i: number, day: Day) =>
    create<Book>({ id: seedId('reading', `done${i}`), title: `Finished book ${i + 1}`, note: '', pages: 250, page: 250, status: 'done', ...base, startedDay: addDays(day, -14), finishedDay: day }, at);
  return {
    books: [
      create<Book>({ id: seedId('reading', 'now'), title: 'My current book', note: '', pages: 280, page: 112, status: 'now', ...base, startedDay: addDays(today, -20) }, at),
      create<Book>({ id: seedId('reading', 'kabir'), title: 'A book from Kabir', note: 'Part two', pages: 300, page: 0, status: 'next', ...base }, at + 1),
      create<Book>({ id: seedId('reading', 'running'), title: 'A book on running', note: 'From your wishlist', pages: 280, page: 0, status: 'next', ...base }, at + 2),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => done(i, `${y}-${String(Math.min(m, i + 1)).padStart(2, '0')}-${String(10 + i).padStart(2, '0')}`)),
      done(7, addDays(monthStart, -12)),
      done(8, addDays(monthStart, -3)),
    ].map((b) => (b.finishedDay && b.finishedDay > today ? { ...b, finishedDay: lastMonth } : b)),
    logs: [],
    prefs: { yearGoal: 12 },
  };
};

export type NewBook = { title: string; pages: number; finishByDay: Day | null; nudgeMin: Min | null };

export type FinishToken = { bookId: string; startedId: string | null; before: { page: number; startedDay: Day | null } };

export type ReadingActions = {
  addBook: (b: NewBook) => Book;
  /** Set the page of a book. Writes a ReadLog row when it moves forward. Does not finish the book. */
  setPage: (bookId: string, page: number) => void;
  finish: (bookId: string) => FinishToken | null;
  undoFinish: (t: FinishToken) => void;
  /** Make a Next up book the current one. The current book moves to Next up with its page kept. */
  start: (id: string) => void;
  reopen: (id: string) => void;
  removeBook: (id: string) => void;
  restoreBook: (id: string) => void;
  setYearGoal: (n: number) => void;
};

export const useReading = persisted('reading', {
  version: 3,
  empty,
  seed,
  migrations: { 2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt']), 3: (old, ctx) => (isV3(old) ? old : migrateReadingV3(old, ctx.now)) as never },
  actions: (set, get): ReadingActions => ({
    addBook: (b) => {
      const hasNow = live(get().books).some((x) => x.status === 'now');
      const book = create<Book>({
        title: b.title.trim(), pages: b.pages, page: 0, status: hasNow ? 'next' : 'now', startedDay: hasNow ? null : dayKey(), finishedDay: null,
        finishByDay: b.finishByDay, nudge: b.nudgeMin === null ? null : { min: b.nudgeMin }, note: '',
      });
      set((s) => ({ books: [...s.books, book] }));
      return book;
    },
    setPage: (bookId, page) => {
      const b = live(get().books).find((x) => x.id === bookId);
      if (!b) return;
      const to = Math.max(0, Math.min(b.pages, Math.round(page)));
      const log = to > b.page ? create<ReadLog>({ bookId, day: dayKey(), fromPage: b.page, toPage: to }) : null;
      set((s) => ({ books: s.books.map((x) => (x.id === bookId ? touch(x, { page: to }) : x)), logs: log ? [...s.logs, log] : s.logs }));
    },
    finish: (bookId) => {
      const b = live(get().books).find((x) => x.id === bookId);
      if (!b || b.status === 'done') return null;
      const nextUp = b.status === 'now' ? live(get().books).find((x) => x.status === 'next') : undefined;
      const today = dayKey();
      const token: FinishToken = { bookId, startedId: nextUp?.id ?? null, before: { page: b.page, startedDay: b.startedDay } };
      const log = b.page < b.pages ? create<ReadLog>({ bookId, day: today, fromPage: b.page, toPage: b.pages }) : null;
      set((s) => ({
        books: s.books.map((x) => (x.id === bookId ? touch(x, { page: x.pages, status: 'done', finishedDay: today }) : nextUp && x.id === nextUp.id ? touch(x, { status: 'now', startedDay: today }) : x)),
        logs: log ? [...s.logs, log] : s.logs,
      }));
      return token;
    },
    undoFinish: (t) =>
      set((s) => ({
        books: s.books.map((x) =>
          x.id === t.bookId ? touch(x, { status: 'now', finishedDay: null, page: t.before.page, startedDay: t.before.startedDay })
            : x.id === t.startedId ? touch(x, { status: 'next', startedDay: null }) : x),
      })),
    start: (id) => {
      const today = dayKey();
      set((s) => ({
        books: s.books.map((b) => (b.id === id ? touch(b, { status: 'now', startedDay: b.startedDay ?? today }) : b.status === 'now' && b.deletedAt === null ? touch(b, { status: 'next' }) : b)),
      }));
    },
    reopen: (id) => {
      const today = dayKey();
      set((s) => ({
        books: s.books.map((b) => (b.id === id ? touch(b, { status: 'now', finishedDay: null, startedDay: b.startedDay ?? today, page: Math.min(b.page, Math.max(0, b.pages - 1)) }) : b.status === 'now' && b.deletedAt === null ? touch(b, { status: 'next' }) : b)),
      }));
    },
    removeBook: (id) => set((s) => ({ books: s.books.map((b) => (b.id === id ? remove(b) : b)) })),
    restoreBook: (id) => set((s) => ({ books: s.books.map((b) => (b.id === id ? unremove(b) : b)) })),
    setYearGoal: (n) => set((s) => ({ prefs: { ...s.prefs, yearGoal: Math.min(365, Math.max(1, Math.round(n))) } })),
  }),
});

/** Books finished in the calendar year of `today`. */
export const finishedInYear = (books: readonly Book[], today: Day): number => {
  const y = String(parseDay(today).y);
  return live(books).filter((b) => b.status === 'done' && b.finishedDay?.startsWith(y)).length;
};

/** Books finished in the month before `today`'s month. */
export const finishedLastMonth = (books: readonly Book[], today: Day): number => {
  const { y, m } = parseDay(today);
  const prev = m === 1 ? `${String(y - 1).padStart(4, '0')}-12` : `${String(y).padStart(4, '0')}-${String(m - 1).padStart(2, '0')}`;
  return live(books).filter((b) => b.status === 'done' && b.finishedDay?.startsWith(prev)).length;
};

