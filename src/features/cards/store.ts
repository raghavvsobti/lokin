import { dropSeedStep, persisted, uid } from '@/lib/store';
import { dueIn, nextInterval, startOfDay, type Grade } from './srs';

export type FlashCard = {
  id: string;
  front: string;
  back: string;
  deck: string;
  /** Local photo uri from the image picker. Stays on the phone. */
  picture?: string;
  readAloud: boolean;
  /** Current interval in days. 0 = never reviewed. */
  interval: number;
  due: number;
  created: number;
};

type CardsData = { cards: FlashCard[] };
type CardsActions = {
  add: (c: Pick<FlashCard, 'front' | 'back' | 'deck' | 'picture' | 'readAloud'>) => void;
  rate: (id: string, grade: Grade) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    cards: CardsData;
  }
}

/** A fresh install: no cards. */
export const empty = (): CardsData => ({ cards: [] });

/** The Space deck from the Cards artboard, all due today. */
export const seed = (): CardsData => {
  const today = startOfDay();
  return {
    cards: [
      ['Which planet is the largest?', 'Jupiter'],
      ['Which planet is closest to the Sun?', 'Mercury'],
      ['What do we call a named pattern of stars?', 'A constellation'],
      ['How long does sunlight take to reach Earth?', 'About 8 minutes'],
    ].map(([front, back], i) => ({ id: `space${i}`, front, back, deck: 'Space', readAloud: true, interval: 0, due: today, created: today + i })),
  };
};

export const useCards = persisted('cards', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): CardsActions => ({
    add: (c) => set((s) => ({ cards: [...s.cards, { ...c, id: uid(), interval: 0, due: startOfDay(), created: Date.now() }] })),
    rate: (id, grade) =>
      set((s) => ({
        cards: s.cards.map((c) => {
          if (c.id !== id) return c;
          const interval = nextInterval(c.interval, grade);
          return { ...c, interval, due: dueIn(interval) };
        }),
      })),
  }),
});
