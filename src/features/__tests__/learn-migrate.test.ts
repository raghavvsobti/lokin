import { migrateCardsV3 } from '../cards/migrate';
import { migrateGoalsV3 } from '../goals/migrate';
import { migrateJournalV3 } from '../journal/migrate';
import { migrateReadingV3 } from '../reading/migrate';
import { migrateWordsV3 } from '../words/migrate';

const AT = 1_765_000_000_000;

describe('learn group v3 migrations (D39)', () => {
  it('LEARN-Mig-01 cards: deck names become Deck records and cards point at them', () => {
    const out = migrateCardsV3({ cards: [{ id: 'c1', deck: 'Space', front: 'Q', back: 'A', interval: 3, due: AT }] }, AT) as { decks: { id: string; name: string }[]; cards: { deckId: string; front: string; interval: number }[] };
    expect(out.decks.map((d) => d.name)).toEqual(['Space']);
    expect(out.cards[0].deckId).toBe(out.decks[0].id);
    expect(out.cards[0]).toMatchObject({ front: 'Q', interval: 3 });
  });
  it('LEARN-Mig-02 words: saved words keep their interval and known words become rows', () => {
    const out = migrateWordsV3({ bank: [{ word: 'Laconic', interval: 7, saved: AT, due: AT }], known: ['Ebullient'], level: 'Advanced', perDay: 2 }, AT) as { bank: { word: string; interval: number }[]; known: { word: string }[]; prefs: { level: string; perDay: number } };
    expect(out.bank[0]).toMatchObject({ word: 'Laconic', interval: 7 });
    expect(out.known[0].word).toBe('Ebullient');
    expect(out.prefs).toMatchObject({ level: 'Advanced', perDay: 2 });
  });
  it('LEARN-Mig-03 journal: each day becomes one record with its text and mood', () => {
    const out = migrateJournalV3({ entries: { '2026-12-01': { text: 'hello', mood: 'Good' } } }, AT) as { entries: { day: string; text: string; mood: string }[] };
    expect(out.entries).toHaveLength(1);
    expect(out.entries[0]).toMatchObject({ day: '2026-12-01', text: 'hello', mood: 'Good' });
  });
  it('LEARN-Mig-04 goals: nothing the user typed is lost', () => {
    const out = migrateGoalsV3({ goals: [{ id: 'g', name: 'Run', area: 'Body', done: 3, target: 10, unit: 'km' }] }, AT) as { goals: { name: string; target: number }[] };
    expect(out.goals[0]).toMatchObject({ name: 'Run', target: 10 });
  });
  it('LEARN-Mig-05 reading: the yearly goal and books carry over', () => {
    const out = migrateReadingV3({ books: [{ id: 'b', title: 'Book', pages: 200, page: 20, status: 'now' }], yearGoal: 20 }, AT) as { books: { title: string; page: number }[]; prefs: { yearGoal: number } };
    expect(out.books[0]).toMatchObject({ title: 'Book', page: 20 });
    expect(out.prefs.yearGoal).toBe(20);
  });
});
