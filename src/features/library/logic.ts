import { diffDays, type Day } from '@/lib/time';

import { GITA, KRISHNA, MEANING, PERSONALITY, POWER } from './decks-a';
import { BIASES, FOCUS, HABITS, MONEY, PEOPLE, STOIC, WAR } from './decks-b';
import type { DeckDef, Lesson } from './types';

/** The shelf, in order. */
export const DECKS: readonly DeckDef[] = [GITA, KRISHNA, POWER, PERSONALITY, HABITS, STOIC, PEOPLE, FOCUS, MONEY, WAR, BIASES, MEANING];

/** How many cards of a shelf deck fall due each day once it is added to flash cards. */
export const CARDS_A_DAY = 3;

export const deckOf = (key: string | undefined): DeckDef | undefined => DECKS.find((d) => d.key === key);
export const lessonsOf = (deck: DeckDef): Lesson[] => deck.lessons.map(([q, t, l, d], n) => ({ id: `${deck.key}:${n}`, deck, n, q, t, l, d }));
const ALL: readonly Lesson[] = DECKS.flatMap(lessonsOf);
export const lessonOf = (id: string): Lesson | undefined => ALL.find((l) => l.id === id);
export const LESSON_COUNT = ALL.length;

/** Read lessons of one deck, and where to open it: the first unread one, or the start when all are read. */
export function progress(deck: DeckDef, read: readonly string[]): { done: number; total: number; next: number } {
  const seen = new Set(read);
  const list = lessonsOf(deck);
  const open = list.findIndex((l) => !seen.has(l.id));
  return { done: list.filter((l) => seen.has(l.id)).length, total: list.length, next: open === -1 ? 0 : open };
}

/**
 * The lesson of the day. The same one all day, a different deck from yesterday, and it walks
 * through every lesson before one comes back.
 */
export function lessonFor(day: Day): Lesson {
  const n = ((diffDays('2026-01-01', day) % LESSON_COUNT) + LESSON_COUNT) % LESSON_COUNT;
  // Round robin over the decks: lesson 0 of each, then lesson 1 of each, skipping decks that ran out.
  const order: Lesson[] = [];
  const most = Math.max(...DECKS.map((d) => d.lessons.length));
  for (let i = 0; i < most; i++) for (const d of DECKS) if (i < d.lessons.length) order.push(lessonsOf(d)[i]!);
  return order[n]!;
}
