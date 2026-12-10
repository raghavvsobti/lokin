import { cancel, scheduleDaily } from '@/lib/notify';
import { dropSeedStep, persisted, uid } from '@/lib/store';
import { DAY } from '@/features/cards/srs';
import { clockOf } from '@/features/goals/store';

export type Book = {
  id: string;
  title: string;
  /** Small line under a Next up book ("Part two", "From your wishlist"). */
  note: string;
  pages: number;
  page: number;
  status: 'now' | 'next' | 'done';
  finishedAt?: number;
  finishBy?: string;
  daily?: string;
  nudge?: string;
  notifId?: string | null;
};

type ReadingData = {
  books: Book[];
  yearGoal: number;
};
type ReadingActions = {
  addBook: (b: { title: string; pages: number; finishBy: string; daily: string; nudge: string }) => void;
  setPage: (page: number) => void;
  start: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    reading: ReadingData;
  }
}

/** A fresh install: no books, a goal of 12 a year. */
export const empty = (): ReadingData => ({ books: [], yearGoal: 12 });

/** 9 of 12 books this year, 2 of them last month, one in progress and two waiting. */
export const seed = (): ReadingData => {
  const now = new Date();
  const thisYear = (m: number) => new Date(now.getFullYear(), m, 15).getTime();
  const lastMonth = () => { const d = new Date(now.getFullYear(), now.getMonth() - 1, 12); return d.getTime(); };
  const done = (i: number, at: number): Book => ({ id: `done${i}`, title: `Book ${i + 1}`, note: '', pages: 250, page: 250, status: 'done', finishedAt: at });
  return {
    books: [
      { id: 'now', title: 'My current book', note: '', pages: 280, page: 112, status: 'now' },
      { id: 'kabir', title: 'A book from Kabir', note: 'Part two', pages: 300, page: 0, status: 'next' },
      { id: 'running', title: 'A book on running', note: 'From your wishlist', pages: 280, page: 0, status: 'next' },
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => done(i, Math.min(thisYear(i), lastMonth() - 20 * DAY))),
      done(7, lastMonth()),
      done(8, lastMonth() + DAY),
    ],
    yearGoal: 12,
  };
};

export const useReading = persisted('reading', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set, get): ReadingActions => ({
    addBook: ({ title, pages, finishBy, daily, nudge }) => {
      const hasNow = get().books.some((b) => b.status === 'now');
      const id = uid();
      set((s) => ({ books: [...s.books, { id, title, note: finishBy ? `Finish by ${finishBy}` : '', pages, page: 0, status: hasNow ? 'next' : 'now', finishBy, daily, nudge, notifId: null }] }));
      const at = clockOf(nudge);
      if (at) {
        scheduleDaily('streak', title, daily || 'Read a few pages', at, 'Reading')
          .then((nid) => set((s) => ({ books: s.books.map((b) => (b.id === id ? { ...b, notifId: nid } : b)) })))
          .catch(() => {});
      }
    },
    setPage: (page) =>
      set((s) => {
        const cur = s.books.find((b) => b.status === 'now');
        if (!cur) return s;
        const p = Math.max(0, Math.min(cur.pages, Math.round(page)));
        if (p < cur.pages) return { books: s.books.map((b) => (b.id === cur.id ? { ...b, page: p } : b)) };
        // Finished: log it and start the first book in Next up.
        cancel(cur.notifId).catch(() => {});
        const nextUp = s.books.find((b) => b.status === 'next');
        return {
          books: s.books.map((b) =>
            b.id === cur.id ? { ...b, page: p, status: 'done' as const, finishedAt: Date.now() } : nextUp && b.id === nextUp.id ? { ...b, status: 'now' as const } : b,
          ),
        };
      }),
    start: (id) =>
      set((s) => ({
        books: s.books.map((b) => (b.id === id ? { ...b, status: 'now' as const } : b.status === 'now' ? { ...b, status: 'next' as const } : b)),
      })),
  }),
});

export function finishedThisYear(books: Book[]) {
  const y = new Date().getFullYear();
  return books.filter((b) => b.status === 'done' && b.finishedAt && new Date(b.finishedAt).getFullYear() === y).length;
}

export function finishedLastMonth(books: Book[]) {
  const d = new Date();
  const from = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
  const to = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  return books.filter((b) => b.status === 'done' && b.finishedAt && b.finishedAt >= from && b.finishedAt < to).length;
}
