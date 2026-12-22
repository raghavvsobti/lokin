import type { Day } from '@/lib/time';
import { useCards, type FlashCard } from './store';

/** For other features. Kids and the Brain tab add cards through here. `dueDay` is when it first comes up, today when left out. */
export function addCardTo(deckName: string, front: string, back: string, dueDay?: Day): FlashCard | null {
  const s = useCards.getState();
  const deck = s.decks.find((d) => d.deletedAt === null && d.name.toLowerCase() === deckName.trim().toLowerCase()) ?? s.addDeck(deckName);
  return deck ? s.addCard({ deckId: deck.id, front, back, dueDay }) : null;
}
