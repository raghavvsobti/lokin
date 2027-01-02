import { useTestClock } from '../../../../test/clock';
import { empty, finishedInYear, useReading } from '../store';

// The clock goes back to real time after each test, so every test sets it.
beforeEach(() => { useTestClock('2026-12-10T09:00'); useReading.setState(empty()); });
const add = (title: string, pages = 100) => useReading.getState().addBook({ title, pages, finishByDay: null, nudgeMin: null });

describe('reading', () => {
  it('LEARN-Reading-01 a fresh store has no books and a yearly goal of 12', () => {
    expect(empty().books).toEqual([]);
    expect(empty().prefs.yearGoal).toBe(12);
  });
  it('LEARN-Reading-02 the first book becomes the current one, the next waits', () => {
    add('A');
    add('B');
    expect(useReading.getState().books.map((b) => b.status)).toEqual(['now', 'next']);
  });
  it('LEARN-Reading-03 finishing starts the next book and undo reverses both', () => {
    add('A');
    add('B');
    const a = useReading.getState().books[0];
    const t = useReading.getState().finish(a.id)!;
    expect(useReading.getState().books.map((b) => b.status)).toEqual(['done', 'now']);
    expect(finishedInYear(useReading.getState().books, '2026-12-10')).toBe(1);
    useReading.getState().undoFinish(t);
    expect(useReading.getState().books.map((b) => b.status)).toEqual(['now', 'next']);
  });
  it('LEARN-Reading-04 a page is kept between 0 and the page count', () => {
    add('A', 50);
    const id = useReading.getState().books[0].id;
    useReading.getState().setPage(id, 999);
    expect(useReading.getState().books[0].page).toBe(50);
  });
});
