import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { dueCards, hiddenDeckIds } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'cards.due': { arg: void; value: number };
    /** Decks Brain leaves out: kid decks whose kid is gone or has Flash cards off. */
    'cards.hiddenDecks': { arg: void; value: string[] };
    'cards.kidDeckStats': { arg: string; value: { total: number; due: number } };
  }
}

registerStats([
  defineStat({
    id: 'cards.due',
    needs: ['cards', 'kids'],
    fn: (s, at) => {
      const hidden = hiddenDeckIds(s.cards.decks, s.kids as never);
      const mine = live(s.cards.cards).filter((c) => !hidden.has(c.deckId));
      return mine.length ? dueCards(mine, dayKey(at)).length : null;
    },
  }),
  defineStat({
    id: 'cards.hiddenDecks',
    needs: ['cards', 'kids'],
    daily: false,
    fn: (s) => {
      const out = [...hiddenDeckIds(s.cards.decks, s.kids as never)];
      return out.length ? out : null;
    },
  }),
  defineStat({
    id: 'cards.kidDeckStats',
    needs: ['cards'],
    fn: (s, at, deckId) => {
      const all = live(s.cards.cards).filter((c) => c.deckId === deckId);
      return all.length ? { total: all.length, due: dueCards(all, dayKey(at)).length } : null;
    },
  }),
]);
