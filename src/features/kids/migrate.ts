import { create } from '@/lib/record';
import type { Ms } from '@/lib/time';
import { useKids, type Kid } from './store';

/** A kid as the account store held it in build apk-141bb7b. */
export type AccountKid = { id: string; name: string; flashCards?: boolean; routine?: boolean; decks?: { id: string; name: string; cards: number; stars: number }[] };

/** The first build's sample kid. A kid that still equals it was never touched (D6). */
export const v1SeedKid = (): AccountKid => ({
  id: 'mira', name: 'Mira', flashCards: true, routine: true,
  decks: [{ id: 'space', name: 'Space', cards: 4, stars: 12 }, { id: 'times', name: 'Times tables', cards: 40, stars: 31 }],
});

const isUntouchedSample = (k: AccountKid): boolean => {
  const s = v1SeedKid();
  return k.id === s.id && k.name === s.name && (k.flashCards ?? true) === s.flashCards && (k.routine ?? true) === s.routine && JSON.stringify(k.decks ?? []) === JSON.stringify(s.decks);
};

/**
 * Turn the kids the account store held into kid records. Drops the untouched sample kid and every
 * kid already moved (same id). Decks and stars were sample numbers no store backed, so they go.
 */
export function kidsFromAccount(old: readonly AccountKid[] | undefined, existing: readonly { id: string }[], at: Ms): Kid[] {
  const have = new Set(existing.map((k) => k.id));
  const out: Kid[] = [];
  for (const k of old ?? []) {
    if (!k || typeof k.id !== 'string' || typeof k.name !== 'string' || !k.name.trim()) continue;
    if (have.has(k.id) || isUntouchedSample(k)) continue;
    out.push({ ...create<Kid>({ name: k.name.trim(), flashCards: k.flashCards ?? true, routine: k.routine ?? true, routineSteps: [] }, at), id: k.id });
  }
  return out;
}

/**
 * Move kids out of the account store into the kids store. Safe to run on every launch: a kid
 * moves once (same id), and the account copy is cleared only after the kids store has it.
 * `readAccount` and `clearAccount` are passed in so this file never imports another feature's store.
 */
export function adoptAccountKids(readAccount: () => readonly AccountKid[] | undefined, clearAccount: () => void, at: Ms): number {
  const old = readAccount();
  if (!old || old.length === 0) return 0;
  const moved = kidsFromAccount(old, useKids.getState().kids, at);
  if (moved.length) useKids.setState((s) => ({ kids: [...s.kids, ...moved] }));
  clearAccount();
  return moved.length;
}
