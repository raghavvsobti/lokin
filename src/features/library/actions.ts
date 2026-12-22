import { addCardTo } from '@/features/cards/actions';
import { addDays, dayKey } from '@/lib/time';

import { CARDS_A_DAY, lessonsOf } from './logic';
import { useLibrary } from './store';
import type { DeckDef } from './types';

/** Turn a shelf deck into flash cards. A few fall due each day, so Brain does not dump 20 on one morning. Returns how many were made. */
export function addToCards(deck: DeckDef): number {
  if (useLibrary.getState().carded.includes(deck.key)) return 0;
  let made = 0;
  for (const l of lessonsOf(deck)) {
    if (addCardTo(deck.name, l.q, l.t, addDays(dayKey(), Math.floor(l.n / CARDS_A_DAY)))) made += 1;
  }
  if (made) useLibrary.getState().markCarded(deck.key);
  return made;
}
