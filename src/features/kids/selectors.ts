import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, diffDays, eachDay, yearlyDay, type Day, type DayRange } from '@/lib/time';
import type { Kid } from './store';

export type KidFlags = { flashCards: boolean; routine: boolean };
export type KidBirthdayOn = { kidId: string; name: string; day: Day; /** Age they turn, when the birth year is known. */ turns: number | null };

declare module '@/lib/stats' {
  interface StatMap {
    'kids.count': { arg: void; value: number };
    /** `selectKidFlags(kidId)`: what the parent switched on. Cards and Today read it. */
    'kids.flags': { arg: string; value: KidFlags };
    /** Kid birthdays inside a range, sorted by day then name. */
    'kids.birthdaysIn': { arg: DayRange; value: KidBirthdayOn[] };
    /** Decks that belong to a kid, with a live card count. Cards link a deck to a kid with `kidId`. */
    'kids.decks': { arg: string; value: { id: string; name: string; cards: number }[] };
    /** The nearest kid birthday from today. */
    'kids.nextBirthday': { arg: void; value: { kidId: string; name: string; inDays: number } };
  }
}

/** The day this kid's birthday falls on in `year`. 29 February follows the kid's choice. */
export const birthdayIn = (k: Pick<Kid, 'birthday'>, year: number): Day | null =>
  k.birthday ? yearlyDay(year, k.birthday.m + 1, k.birthday.d, k.birthday.feb29 ?? 'feb28') : null;

export function birthdaysIn(kids: readonly Kid[], range: DayRange): KidBirthdayOn[] {
  const years = new Set(eachDay(range).map((d) => Number(d.slice(0, 4))));
  const out: KidBirthdayOn[] = [];
  for (const k of live(kids as Kid[])) {
    for (const y of years) {
      const day = birthdayIn(k, y);
      if (day && day >= range.from && day <= range.to) out.push({ kidId: k.id, name: k.name, day, turns: k.birthYear ? y - k.birthYear : null });
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.name.localeCompare(b.name)));
}

registerStats([
  defineStat({ id: 'kids.count', needs: ['kids'], daily: false, fn: (s) => live(s.kids.kids).length || null }),
  defineStat({
    id: 'kids.flags',
    needs: ['kids'],
    daily: false,
    fn: (s, _at, id) => {
      const k = live(s.kids.kids).find((x) => x.id === id);
      return k ? { flashCards: k.flashCards, routine: k.routine } : null;
    },
  }),
  defineStat({
    id: 'kids.decks',
    needs: ['kids', 'cards'],
    daily: false,
    fn: (s, _at, kidId) => {
      const cards = live(s.cards?.cards ?? []);
      const decks = (live(s.cards?.decks ?? []) as ((typeof s.cards.decks)[number] & { kidId?: string | null })[])
        .filter((d) => d.kidId === kidId)
        .map((d) => ({ id: d.id, name: d.name, cards: cards.filter((c) => c.deckId === d.id).length }));
      return decks.length ? decks : null;
    },
  }),
  defineStat({ id: 'kids.birthdaysIn', needs: ['kids'], fn: (s, _at, r) => birthdaysIn(s.kids.kids, r) }),
  defineStat({
    id: 'kids.nextBirthday',
    needs: ['kids'],
    fn: (s, at) => {
      const today = dayKey(at);
      const year = Number(today.slice(0, 4));
      const all = live(s.kids.kids).flatMap((k) => {
        const days = [birthdayIn(k, year), birthdayIn(k, year + 1)].filter((d): d is Day => !!d && d >= today);
        return days[0] ? [{ kidId: k.id, name: k.name, inDays: diffDays(today, days[0]) }] : [];
      });
      all.sort((a, b) => a.inDays - b.inDays || a.name.localeCompare(b.name));
      return all[0] ?? null;
    },
  }),
]);
