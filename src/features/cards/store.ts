import { isV3 } from '@/features/learn-shape';
import { seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { dayKey, now, type Day, type Ms } from '@/lib/time';
import { migrateCardsV3 } from './migrate';
import { dueIn, nextInterval, type Grade } from './srs';

/** `kidId` set: a kid's deck, made from Kids. It shows on Brain only while that kid's Flash cards switch is on. */
export type Deck = BaseRecord & { name: string; kidId?: string | null };

export type FlashCard = BaseRecord & {
  deckId: string;
  front: string;
  back: string;
  /** A photo copied into the app's own folder (D20). */
  picture?: MediaRef;
  /** A photo path kept from before v3. Shown as is, never copied. */
  legacyPicture?: string;
  readAloud: boolean;
  /** Current interval in days. 0 = never reviewed. */
  interval: number;
  dueDay: Day;
  lastReviewedDay: Day | null;
  lapses: number;
};

export type CardReview = BaseRecord & {
  cardId: string;
  day: Day;
  grade: Grade;
  intervalBefore: number;
  intervalAfter: number;
  /** What the card looked like before, so Undo can put it back. */
  dueBefore: Day;
  lapsesBefore: number;
  lastBefore: Day | null;
};

export type CardsData = {
  decks: Deck[];
  cards: FlashCard[];
  reviews: CardReview[];
  /** The deck Make a card opens with. */
  lastDeckId: string | null;
  /** The deck chip picked on Brain. null is every deck. */
  filterDeckId: string | null;
};

export const CARD_CAP = 20_000;

declare module '@/lib/store' {
  interface StoreDataMap {
    cards: CardsData;
  }
}

/** A fresh install: no decks, no cards. */
export const empty = (): CardsData => ({ decks: [], cards: [], reviews: [], lastDeckId: null, filterDeckId: null });

/** The Space deck from the Cards artboard, all due today. */
export const seed = (at: Ms): CardsData => {
  const today = dayKey(at);
  const deck = create<Deck>({ id: seedId('cards', 'space'), name: 'Space' }, at);
  const cards = [
    ['Which planet is the largest?', 'Jupiter'],
    ['Which planet is closest to the Sun?', 'Mercury'],
    ['What do we call a named pattern of stars?', 'A constellation'],
    ['How long does sunlight take to reach Earth?', 'About 8 minutes'],
  ].map(([front, back], i) =>
    create<FlashCard>({ id: seedId('cards', `space${i}`), deckId: deck.id, front, back, readAloud: false, interval: 0, dueDay: today, lastReviewedDay: null, lapses: 0 }, at + i),
  );
  return { decks: [deck], cards, reviews: [], lastDeckId: deck.id, filterDeckId: null };
};

type NewCard = { deckId: string; front: string; back: string; picture?: MediaRef; readAloud?: boolean };

export type CardsActions = {
  addDeck: (name: string, kidId?: string | null) => Deck | null;
  addCard: (c: NewCard) => FlashCard | null;
  updateCard: (id: string, patch: Partial<Pick<FlashCard, 'front' | 'back' | 'picture' | 'deckId' | 'readAloud' | 'legacyPicture'>>) => void;
  removeCard: (id: string) => void;
  restoreCard: (id: string) => void;
  /** Grade a card. Returns the review row, so Undo can find it. */
  grade: (cardId: string, grade: Grade) => CardReview | null;
  undoGrade: (reviewId: string) => void;
  setFilter: (deckId: string | null) => void;
};

/** A deck name is 1 to 40 characters and unique ignoring case among the same owner's decks (yours, or one kid's). */
export function deckNameError(name: string, decks: readonly Deck[], kidId: string | null = null): string | null {
  const n = name.trim();
  if (!n) return 'Add a deck name';
  if (Array.from(n).length > 40) return 'Deck names are up to 40 characters';
  if (live(decks).some((d) => (d.kidId ?? null) === kidId && d.name.trim().toLowerCase() === n.toLowerCase())) return 'You already have that deck';
  return null;
}

export const useCards = persisted('cards', {
  version: 3,
  empty,
  seed,
  migrations: { 2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt']), 3: (old, ctx) => (isV3(old) ? old : migrateCardsV3(old, ctx.now)) as never },
  media: (d) => d.cards.flatMap((c) => (c.picture ? [c.picture] : [])),
  actions: (set, get): CardsActions => ({
    addDeck: (name, kidId = null) => {
      if (deckNameError(name, get().decks, kidId)) return null;
      const deck = create<Deck>({ name: name.trim(), ...(kidId ? { kidId } : {}) });
      set((s) => ({ decks: [...s.decks, deck], lastDeckId: deck.id }));
      return deck;
    },
    addCard: (c) => {
      if (live(get().cards).length >= CARD_CAP) return null;
      const card = create<FlashCard>({
        deckId: c.deckId, front: c.front.trim(), back: c.back.trim(), picture: c.picture, readAloud: c.readAloud ?? false,
        interval: 0, dueDay: dayKey(), lastReviewedDay: null, lapses: 0,
      });
      set((s) => ({ cards: [...s.cards, card], lastDeckId: c.deckId }));
      return card;
    },
    updateCard: (id, patch) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? touch(c, patch) : c)) })),
    removeCard: (id) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? remove(c) : c)) })),
    restoreCard: (id) => set((s) => ({ cards: s.cards.map((c) => (c.id === id ? unremove(c) : c)) })),
    grade: (cardId, grade) => {
      const card = get().cards.find((c) => c.id === cardId && c.deletedAt === null);
      if (!card) return null;
      const today = dayKey();
      const interval = nextInterval(card.interval, grade);
      const review = create<CardReview>({
        cardId, day: today, grade, intervalBefore: card.interval, intervalAfter: interval,
        dueBefore: card.dueDay, lapsesBefore: card.lapses, lastBefore: card.lastReviewedDay,
      });
      set((s) => ({
        reviews: [...s.reviews, review],
        cards: s.cards.map((c) =>
          c.id === cardId ? touch(c, { interval, dueDay: dueIn(interval, today), lastReviewedDay: today, lapses: grade === 'forgot' ? c.lapses + 1 : c.lapses }) : c,
        ),
      }));
      return review;
    },
    undoGrade: (reviewId) => {
      const review = get().reviews.find((r) => r.id === reviewId && r.deletedAt === null);
      if (!review) return;
      set((s) => ({
        reviews: s.reviews.map((r) => (r.id === reviewId ? remove(r) : r)),
        cards: s.cards.map((c) =>
          c.id === review.cardId ? touch(c, { interval: review.intervalBefore, dueDay: review.dueBefore, lapses: review.lapsesBefore, lastReviewedDay: review.lastBefore }) : c,
        ),
      }));
    },
    setFilter: (filterDeckId) => set({ filterDeckId }),
  }),
});

type KidFlags = { kids?: readonly { id: string; flashCards: boolean; deletedAt: number | null }[] } | undefined;

/** Kid decks to keep off Brain: the kid is gone, or their Flash cards switch is off. */
export function hiddenDeckIds(decks: readonly Deck[], kids: KidFlags): Set<string> {
  const on = new Set((kids?.kids ?? []).filter((k) => k.deletedAt === null && k.flashCards).map((k) => k.id));
  return new Set(decks.filter((d) => d.kidId && !on.has(d.kidId)).map((d) => d.id));
}

/** Cards due on or before `today`, oldest due first, then oldest made. Optional deck filter. */
export function dueCards(cards: readonly FlashCard[], today: Day, deckId: string | null = null): FlashCard[] {
  return cards
    .filter((c) => c.deletedAt === null && c.dueDay <= today && (deckId === null || c.deckId === deckId))
    .sort((a, b) => (a.dueDay < b.dueDay ? -1 : a.dueDay > b.dueDay ? 1 : a.createdAt - b.createdAt));
}

