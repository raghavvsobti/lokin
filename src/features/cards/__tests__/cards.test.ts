import { useTestClock } from '../../../../test/clock';
import { dueIn, nextInterval } from '../srs';
import { dueCards, empty, useCards } from '../store';

const fresh = () => useCards.setState(empty());
beforeEach(() => { useTestClock('2026-12-10T09:00'); });
beforeEach(fresh);

describe('cards', () => {
  it('LEARN-Cards-01 a fresh store has no cards and no decks', () => {
    expect(empty().cards).toEqual([]);
    expect(empty().decks).toEqual([]);
  });
  it('LEARN-Cards-04 Kinda from interval 7 gives 3', () => expect(nextInterval(7, 'kinda')).toBe(3));
  it('LEARN-Cards-05 Easy from interval 14 gives 30', () => expect(nextInterval(14, 'easy')).toBe(30));
  it('LEARN-Cards-03 Easy from interval 0 gives 7 and the due day is 7 calendar days on', () => {
    const deck = useCards.getState().addDeck('Space')!;
    const card = useCards.getState().addCard({ deckId: deck.id, front: 'Q', back: 'A' })!;
    useCards.getState().grade(card.id, 'easy');
    const c = useCards.getState().cards[0];
    expect(c.interval).toBe(7);
    expect(c.dueDay).toBe(dueIn(7, '2026-12-10'));
    expect(c.dueDay).toBe('2026-12-17');
    expect(dueCards(useCards.getState().cards, '2026-12-10', null)).toEqual([]);
  });
  it('LEARN-Cards-06 Forgot gives interval 1 and counts a lapse', () => {
    const deck = useCards.getState().addDeck('Space')!;
    const card = useCards.getState().addCard({ deckId: deck.id, front: 'Q', back: 'A' })!;
    useCards.getState().grade(card.id, 'easy');
    useCards.getState().grade(card.id, 'forgot');
    expect(useCards.getState().cards[0].interval).toBe(1);
    expect(useCards.getState().cards[0].lapses).toBe(1);
  });
  it('LEARN-Cards-07 undo puts the card back as it was', () => {
    const deck = useCards.getState().addDeck('Space')!;
    const card = useCards.getState().addCard({ deckId: deck.id, front: 'Q', back: 'A' })!;
    const row = useCards.getState().grade(card.id, 'easy')!;
    useCards.getState().undoGrade(row.id);
    expect(useCards.getState().cards[0].interval).toBe(0);
    expect(useCards.getState().cards[0].dueDay).toBe('2026-12-10');
  });
  it('LEARN-Cards-08 a deck name must be unique and not empty', () => {
    expect(useCards.getState().addDeck('  ')).toBeNull();
    expect(useCards.getState().addDeck('Space')).not.toBeNull();
    expect(useCards.getState().addDeck('space')).toBeNull();
  });
});
