import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { dueCards } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'cards.due': { arg: void; value: number };
    'cards.kidDeckStats': { arg: string; value: { total: number; due: number } };
  }
}

registerStats([
  defineStat({
    id: 'cards.due',
    needs: ['cards'],
    fn: (s, at) => (live(s.cards.cards).length ? dueCards(s.cards.cards, dayKey(at)).length : null),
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
