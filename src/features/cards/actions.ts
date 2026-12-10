import { useCards, type FlashCard } from './store';

/** For other features. Kids and the Brain tab add cards through here. */
export function addCardTo(deckName: string, front: string, back: string): FlashCard | null {
  const s = useCards.getState();
  const deck = s.decks.find((d) => d.deletedAt === null && d.name.toLowerCase() === deckName.trim().toLowerCase()) ?? s.addDeck(deckName);
  return deck ? s.addCard({ deckId: deck.id, front, back }) : null;
}
