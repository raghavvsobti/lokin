import { MAX_BOUGHT } from '@/features/habits/streak';
import type { DoneMark, Traveler } from '@/features/habits/look';

/** What the shop sells. */
export type ItemId = 'freeze' | 'boost' | 'bike' | 'rocket' | 'auto' | 'star' | 'heart';

export type Item = {
  id: ItemId;
  name: string;
  /** What the confirm sheet says it is: "a streak freeze". */
  a: string;
  line: string;
  cost: number;
  /** A freeze or a boost can be bought again. An unlock is bought once. */
  kind: 'freeze' | 'boost' | 'unlock';
};

export const ITEMS: readonly Item[] = [
  { id: 'freeze', kind: 'freeze', name: 'Streak freeze', a: 'a streak freeze', cost: 250, line: 'Saves one missed day. It never expires.' },
  { id: 'boost', kind: 'boost', name: 'Double Spark day', a: 'a double Spark day', cost: 150, line: 'Everything you earn tomorrow counts twice.' },
  { id: 'bike', kind: 'unlock', name: 'Bike', a: 'the bike', cost: 400, line: 'A new rider for The grind road.' },
  { id: 'auto', kind: 'unlock', name: 'Auto rickshaw', a: 'the auto rickshaw', cost: 600, line: 'Putt putt along The grind road.' },
  { id: 'rocket', kind: 'unlock', name: 'Rocket', a: 'the rocket', cost: 800, line: 'The fastest way down The grind road.' },
  { id: 'star', kind: 'unlock', name: 'Star mark', a: 'the star mark', cost: 200, line: 'A star on every finished stop.' },
  { id: 'heart', kind: 'unlock', name: 'Heart mark', a: 'the heart mark', cost: 200, line: 'A heart on every finished stop.' },
];

export const itemOf = (id: string): Item | undefined => ITEMS.find((i) => i.id === id);

/** Travelers and marks that cost Spark. The runner, the car, the flame and the check are free. */
export const LOCKED_TRAVELERS: readonly Traveler[] = ['bike', 'auto', 'rocket'];
export const LOCKED_MARKS: readonly DoneMark[] = ['star', 'heart'];

/** Is this traveler or mark free, or bought? */
export const isOpen = (owned: readonly string[], id: string): boolean => {
  const paid = (LOCKED_TRAVELERS as readonly string[]).includes(id) || (LOCKED_MARKS as readonly string[]).includes(id);
  return !paid || owned.includes(id);
};

export const confirmLine = (i: Item): string => `Buy ${i.a} for ${i.cost} Spark?`;
export const boughtLine = (i: Item): string => (i.kind === 'unlock' ? `${i.name} unlocked.` : i.kind === 'freeze' ? 'Streak freeze added.' : 'Tomorrow counts twice.');

/** How many bought freezes can wait in hand at once. */
export const FREEZE_CAP = MAX_BOUGHT;
