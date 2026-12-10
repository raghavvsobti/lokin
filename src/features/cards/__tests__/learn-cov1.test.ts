import { useTestClock } from '../../../../test/clock';
import { dueCards, empty, useCards } from '../store';

beforeEach(() => useCards.setState(empty()));

describe('cards coverage', () => {
  it('LEARN-Cards-09 grading Forgot on the 25 hour autumn day makes the card due the next calendar day, not today', () => {
    // 1 Nov 2026 is the day the clocks go back in New York: 25 hours long.
    useTestClock('2026-11-01T23:30', 'America/New_York');
    const deck = useCards.getState().addDeck('Space')!;
    const c = useCards.getState().addCard({ deckId: deck.id, front: 'Q', back: 'A' })!;
    expect(c.dueDay).toBe('2026-11-01');
    useCards.getState().grade(c.id, 'forgot');
    const after = useCards.getState().cards[0];
    expect(after.dueDay).toBe('2026-11-02');
    expect(dueCards(useCards.getState().cards, '2026-11-01')).toEqual([]);
    expect(dueCards(useCards.getState().cards, '2026-11-02')).toHaveLength(1);
  });

  it('LEARN-Cards-20 selecting the due cards out of 5,000 takes under 200 ms', () => {
    useTestClock('2026-12-10T09:00');
    const deck = useCards.getState().addDeck('Space')!;
    const base = useCards.getState().addCard({ deckId: deck.id, front: 'Q', back: 'A' })!;
    const cards = Array.from({ length: 5000 }, (_, i) => ({ ...base, id: `c${i}`, front: `Q${i}`, createdAt: i, dueDay: i % 2 ? '2026-12-10' : '2027-01-01' }));
    const t0 = performance.now();
    const due = dueCards(cards, '2026-12-10', deck.id);
    const ms = performance.now() - t0;
    expect(due).toHaveLength(2500);
    expect(due[0].id).toBe('c1');
    expect(ms).toBeLessThan(200);
  });
});
