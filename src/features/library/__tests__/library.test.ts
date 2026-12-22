import { useCards } from '@/features/cards/store';
import { registry } from '@/lib/registry';
import { addDays, dayKey } from '@/lib/time';

import { addToCards } from '../actions';
import { DECKS, LESSON_COUNT, lessonFor, lessonsOf, progress } from '../logic';

beforeEach(() => registry.resetAll());

describe('SHELF the ready decks', () => {
  it('SHELF-01 every lesson has a question, an answer, a body and something to do, and no key repeats', () => {
    expect(new Set(DECKS.map((d) => d.key)).size).toBe(DECKS.length);
    expect(DECKS.find((d) => d.key === 'gita')!.lessons).toHaveLength(18);
    for (const d of DECKS) for (const l of lessonsOf(d)) {
      for (const part of [l.q, l.t, l.l, l.d]) { expect(part.trim().length).toBeGreaterThan(3); expect(part).not.toMatch(/[—–]/); }
    }
  });

  it('SHELF-02 the lesson of the day holds all day, changes deck tomorrow and none repeats before all were shown', () => {
    const start = dayKey();
    expect(lessonFor(start).id).toBe(lessonFor(start).id);
    expect(lessonFor(start).deck.key).not.toBe(lessonFor(addDays(start, 1)).deck.key);
    expect(new Set(Array.from({ length: LESSON_COUNT }, (_, i) => lessonFor(addDays(start, i)).id)).size).toBe(LESSON_COUNT);
    expect(lessonFor('2020-02-29').id).toBeTruthy();
  });

  it('SHELF-03 progress opens at the first unread lesson', () => {
    const d = DECKS[0]!;
    expect(progress(d, ['gita:0', 'gita:2'])).toEqual({ done: 2, total: 18, next: 1 });
    expect(progress(d, lessonsOf(d).map((l) => l.id)).next).toBe(0);
  });

  it('SHELF-04 a deck becomes flash cards once, three a day', () => {
    expect(addToCards(DECKS[0]!)).toBe(18);
    expect(addToCards(DECKS[0]!)).toBe(0);
    const cards = useCards.getState().cards;
    expect(cards.filter((c) => c.dueDay === dayKey())).toHaveLength(3);
    expect(cards.filter((c) => c.dueDay === addDays(dayKey(), 5))).toHaveLength(3);
  });
});
