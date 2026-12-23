import { MAX_BOUGHT } from '@/features/habits/streak';

/** What the shop sells. Looks use the id they are stored under: `theme:chai`, `sky:aurora`, `sound:pop`, `confetti:stars`. */
export type ItemId = string;

export type Slot = 'traveler' | 'mark' | 'theme' | 'sky' | 'sound' | 'confetti';

export type Item = {
  id: ItemId;
  name: string;
  /** What the confirm sheet says it is: "a streak freeze". */
  a: string;
  line: string;
  cost: number;
  /** A freeze, a boost, a repair, a rest pass or a mystery box can be bought again. An unlock is bought once. */
  kind: 'freeze' | 'boost' | 'repair' | 'rest' | 'mystery' | 'unlock';
  /** Helpers protect or boost. Looks are for fun and never touch scoring. */
  shelf: 'helpers' | 'looks';
  /** Which part of the app a look changes. */
  slot?: Slot;
  /** Only on sale while this season is on. Once bought, yours for good. */
  season?: string;
};

const look = (slot: Slot, key: string, name: string, a: string, cost: number, line: string, season?: string): Item => ({
  id: slot === 'traveler' || slot === 'mark' ? key : `${slot}:${key}`, kind: 'unlock', shelf: 'looks', slot, name, a, cost, line, ...(season ? { season } : null),
});

export const ITEMS: readonly Item[] = [
  { id: 'freeze', kind: 'freeze', shelf: 'helpers', name: 'Streak freeze', a: 'a streak freeze', cost: 400, line: 'Saves a day you miss from the day you buy it. It never expires.' },
  { id: 'repair', kind: 'repair', shelf: 'helpers', name: 'Streak repair', a: 'a streak repair', cost: 1000, line: 'Buy a broken streak back within 24 hours of the break.' },
  { id: 'rest', kind: 'rest', shelf: 'helpers', name: 'Rest day pass', a: 'a rest day pass', cost: 250, line: 'Plan a day off. No guilt and no freeze used.' },
  { id: 'boost', kind: 'boost', shelf: 'helpers', name: 'Double Spark day', a: 'a double Spark day', cost: 150, line: 'Everything you earn tomorrow counts twice.' },
  { id: 'mystery', kind: 'mystery', shelf: 'looks', name: 'Mystery box', a: 'a mystery box', cost: 150, line: 'One look you do not own, picked for you.' },
  look('traveler', 'bike', 'Bike', 'the bike', 400, 'A new rider for The grind road.'),
  look('traveler', 'auto', 'Auto rickshaw', 'the auto rickshaw', 600, 'Putt putt along The grind road.'),
  look('traveler', 'rocket', 'Rocket', 'the rocket', 800, 'The fastest way down The grind road.'),
  look('mark', 'star', 'Star mark', 'the star mark', 200, 'A star on every finished stop.'),
  look('mark', 'heart', 'Heart mark', 'the heart mark', 200, 'A heart on every finished stop.'),
  look('theme', 'monsoon', 'Monsoon theme', 'the Monsoon theme', 500, 'Rain grey paper and a deep teal.'),
  look('theme', 'chai', 'Chai theme', 'the Chai theme', 800, 'Warm milk tea browns.'),
  look('theme', 'neon', 'Midnight neon theme', 'the Midnight neon theme', 1000, 'Ink blue paper and a bright violet.'),
  look('theme', 'dusk', 'Desert dusk theme', 'the Desert dusk theme', 1200, 'Sand paper and a burnt orange.'),
  look('theme', 'diwali', 'Diwali gold theme', 'the Diwali gold theme', 1500, 'Deep maroon and lamp gold.'),
  look('sky', 'aurora', 'Aurora sky', 'the Aurora sky', 600, 'Green and violet ribbons over the road.'),
  look('sky', 'rain', 'Rain sky', 'the Rain sky', 600, 'Soft rain falls behind the road.'),
  look('sky', 'city', 'City lights sky', 'the City lights sky', 600, 'A skyline with lit windows.'),
  look('sound', 'pop', 'Pop tick sound', 'the Pop tick sound', 150, 'A short bubble pop when you tick.'),
  look('sound', 'chime', 'Chime tick sound', 'the Chime tick sound', 200, 'A clear two note chime.'),
  look('sound', 'marimba', 'Marimba tick sound', 'the Marimba tick sound', 250, 'A woody little run of notes.'),
  look('sound', 'sparkle', 'Sparkle tick sound', 'the Sparkle tick sound', 300, 'A bright rising sparkle.'),
  look('confetti', 'stars', 'Star confetti', 'the star confetti', 150, 'Little stars instead of squares.'),
  look('confetti', 'hearts', 'Heart confetti', 'the heart confetti', 200, 'Hearts for every burst.'),
  look('confetti', 'rainbow', 'Rainbow confetti', 'the rainbow confetti', 300, 'Every colour at once.'),
  look('confetti', 'fireworks', 'Fireworks confetti', 'the fireworks confetti', 300, 'Gold and white sparks. New Year only.', 'newyear'),
  look('confetti', 'colours', 'Holi colours confetti', 'the Holi colours confetti', 300, 'Bright powder colours. Holi only.', 'holi'),
  look('confetti', 'lanterns', 'Lantern confetti', 'the lantern confetti', 300, 'Soft gold lanterns. Ramadan only.', 'ramadan'),
  look('confetti', 'crescents', 'Crescent confetti', 'the crescent confetti', 300, 'Little moons and stars. Eid only.', 'eid'),
  look('confetti', 'diyas', 'Diya confetti', 'the diya confetti', 300, 'Tiny flames. Diwali only.', 'diwali'),
  look('confetti', 'snow', 'Snow confetti', 'the snow confetti', 300, 'White flakes. Christmas only.', 'christmas'),
];

export const itemOf = (id: string): Item | undefined => ITEMS.find((i) => i.id === id);

/** The shelves on the shop screen. */
export const helpers = (): Item[] => ITEMS.filter((i) => i.shelf === 'helpers');
export const looks = (): Item[] => ITEMS.filter((i) => i.shelf === 'looks' && i.kind !== 'mystery' && !i.season);
export const MYSTERY = ITEMS.find((i) => i.kind === 'mystery')!;

/** Travelers and marks that cost Spark. The car, Flick, the runner, the flame and the check are free. */
export const LOCKED_TRAVELERS = ['bike', 'auto', 'rocket'] as const;
export const LOCKED_MARKS = ['star', 'heart'] as const;

/** Is this traveler or mark free, or bought? */
export const isOpen = (owned: readonly string[], id: string): boolean => {
  const paid = (LOCKED_TRAVELERS as readonly string[]).includes(id) || (LOCKED_MARKS as readonly string[]).includes(id);
  return !paid || owned.includes(id);
};

export const confirmLine = (i: Item): string => `Buy ${i.a} for ${i.cost} Spark?`;
export const boughtLine = (i: Item): string => {
  switch (i.kind) {
    case 'freeze': return 'Streak freeze added.';
    case 'boost': return 'Tomorrow counts twice.';
    case 'repair': return 'Streak repaired.';
    case 'rest': return 'Day off planned.';
    case 'mystery': return 'Mystery box opened.';
    default: return `${i.name} unlocked.`;
  }
};

/** How many bought freezes can wait in hand at once. */
export const FREEZE_CAP = MAX_BOUGHT;

/** Looks a mystery box can give: every look on the shelf, never a seasonal one. */
export const MYSTERY_POOL: readonly string[] = looks().map((i) => i.id);

/** Nothing owned yet. One shared list, so a screen that reads ownership does not see a new array every render. */
export const NO_LOOKS: readonly string[] = [];
