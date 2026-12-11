import type { HeroSet } from '@/theme/themes';

export type TourStep = {
  id: string;
  /** The hero colour key, so each step wears the current theme. */
  hero: keyof HeroSet;
  icon: 'today' | 'people' | 'health' | 'learn' | 'stuff' | 'bell';
  kicker: string;
  title: string;
  body: string;
  /** Three short things to try. */
  tries: readonly [string, string, string];
  /** Where "Show me" jumps. */
  to: string;
};

/** The first-run tour: one card per tab, then pings and themes. Read in about a minute. */
export const TOUR: readonly TourStep[] = [
  {
    id: 'today', hero: 'sky', icon: 'today', kicker: 'Today',
    title: 'Tick 3. Light the flame.', body: 'Today holds your habits in time order. Three ticks light the day and keep your streak.',
    tries: ['Tap a habit to tick it', 'Tap + to add a task, a reminder or a habit', 'Stuck? Shake the phone and it picks one thing'], to: 'Main',
  },
  {
    id: 'squad', hero: 'rose', icon: 'people', kicker: 'Squad',
    title: 'Your people, not a contact list.', body: 'Add the few who matter. lokin tells you who you owe a call and wishes them at midnight.',
    tries: ['Add someone from your contacts', 'Call on Phone, WhatsApp or Botim', 'Open the map and send your spot'], to: 'People',
  },
  {
    id: 'glow', hero: 'mint', icon: 'health', kicker: 'Glow',
    title: 'Body stuff, minus the guilt.', body: 'Water, sleep, gym, medicine and a breathing timer. Log in one tap and move on.',
    tries: ['Tilt the phone on Water. It sloshes', 'Set a water reminder', 'Try a 3 minute breather'], to: 'Health',
  },
  {
    id: 'brain', hero: 'butter', icon: 'learn', kicker: 'Brain',
    title: 'A notebook that talks back.', body: 'A journal page, a mood check, flash cards, a word a day and the goals you keep postponing.',
    tries: ['Write three lines in Journal', 'Make a deck and flip a card', 'Set one goal with a date'], to: 'Cards',
  },
  {
    id: 'stash', hero: 'sand', icon: 'stuff', kicker: 'Stash',
    title: 'The drawer for everything else.', body: 'Clothes, lists, gadgets, bills and documents. Find the warranty before the thing breaks.',
    tries: ['Start a shopping list', 'Add a gadget with its bill', 'Lock a document in the vault'], to: 'Things',
  },
  {
    id: 'yours', hero: 'pop', icon: 'bell', kicker: 'Make it yours',
    title: 'Your pings. Your colours.', body: 'Pick what buzzes and when it stays quiet. Then pick a theme. Everything stays on this phone.',
    tries: ['Settings, Pings: send a test ping', 'Settings, Theme: try Matcha or Newsprint', 'Settings, Export: keep a backup'], to: 'Settings',
  },
];
