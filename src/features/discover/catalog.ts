import type { TabKey } from '@/lib/routes';
import type { IconName } from '@/ui/icon';

/** The sections of the More page, in order. The first five are the tabs. */
export type Area = 'today' | 'people' | 'health' | 'learn' | 'stuff' | 'app';

export const AREAS: readonly { key: Area; label: string; tab: TabKey }[] = [
  { key: 'today', label: 'Today', tab: 'today' },
  { key: 'people', label: 'Squad', tab: 'people' },
  { key: 'health', label: 'Glow', tab: 'health' },
  { key: 'learn', label: 'Brain', tab: 'learn' },
  { key: 'stuff', label: 'Stash', tab: 'stuff' },
  { key: 'app', label: 'The app', tab: 'more' },
];

/**
 * One place a person can go. `id` is the artboard name it opens, so it is unique.
 * `core` places cannot be switched off (the app needs them to be found).
 * `words` are searched, never shown.
 */
export type Feature = { id: string; name: string; line: string; icon: IconName; area: Area; core?: boolean; words?: string; /** Listed in More and Glow, but never found by search, tips or the recent shortcuts. */ quiet?: boolean };

/** Every place in the app, once. Search, the More page, the daily tip and the switches all read this list. */
export const FEATURES: readonly Feature[] = [
  { id: 'Streak', area: 'today', icon: 'flag', name: 'Streak', line: 'Your flame, freezes and best run.', core: true, words: 'flame habit' },
  { id: 'Spark', area: 'today', icon: 'flag', name: 'Spark', line: 'Points for every streak. Spend them in the shop.', words: 'xp points score level shop freeze' },
  { id: 'Routine', area: 'today', icon: 'tick', name: 'The grind', line: 'Your habits in time order.', core: true, words: 'habits routine' },
  { id: 'Ai', area: 'today', icon: 'send', name: 'Flick', line: 'Talk to your flame. It knows your day and fills the app in for you.', words: 'ai chat bot assistant coach claude gemini help ask' },
  { id: 'QuickAdd', area: 'today', icon: 'plus', name: 'Quick add', line: 'Type it like you would say it.', core: true },
  { id: 'Todo', area: 'today', icon: 'list', name: 'Tasks', line: 'One-off things to finish.', words: 'to do' },
  { id: 'Tasks', area: 'today', icon: 'bell', name: 'Reminders', line: 'Nudges at a time or a place.' },
  { id: 'Calendar', area: 'today', icon: 'cal', name: 'Calendar', line: 'Events, flights and birthdays.', words: 'events plans' },
  { id: 'Notes', area: 'today', icon: 'pen', name: 'Notes', line: 'Notes, checklists and drawings.', words: 'notebook checklist' },
  { id: 'Alarms', area: 'today', icon: 'clock', name: 'Wake-up calls', line: 'Real alarms, set from your habits.', words: 'alarm wake up clock' },
  { id: 'Modes', area: 'today', icon: 'moon', name: 'Modes', line: 'Sick, travel or a day off. Streaks pause.', words: 'pause sick travel rest' },
  { id: 'CheckIn', area: 'today', icon: 'cup', name: 'Check-in', line: 'Meals, drinks and haircuts in a few taps.', words: 'food lunch dinner breakfast' },
  { id: 'Boost', area: 'today', icon: 'send', name: 'Daily boost', line: 'A line to get you moving.', words: 'motivation quotes' },
  { id: 'Pixels', area: 'today', icon: 'stuff', name: 'Year in pixels', line: 'Your year, one square a day.', words: 'grid mood year' },
  { id: 'Capsule', area: 'today', icon: 'lock', name: 'Time capsule', line: 'A letter to future you, sealed.', words: 'letter future' },

  { id: 'ContactSwipe', area: 'people', icon: 'plus', name: 'Add from contacts', line: 'Swipe right to add, left to skip.', words: 'contacts swipe import' },
  { id: 'Roulette', area: 'people', icon: 'people', name: 'Squad roulette', line: 'Spin to pick who to call.', words: 'random call spin' },
  { id: 'Map', area: 'people', icon: 'pin', name: 'Where y’all at', line: 'A live map and saved places.', words: 'map location places' },
  { id: 'Kids', area: 'people', icon: 'heart', name: 'Kids', line: 'Birthdays, sizes and school stuff.', words: 'children school' },

  { id: 'Water', area: 'health', icon: 'cup', name: 'Water', line: 'Tap a glass. Fill the tank.', words: 'drink hydrate glass tank' },
  { id: 'Medicine', area: 'health', icon: 'pill', name: 'Medicine', line: 'Doses, times and refills.', words: 'pills meds tablets doses' },
  { id: 'Sips', area: 'health', icon: 'cup', name: 'Sip check', line: 'Coffee, tea and drinks.', words: 'caffeine coffee tea alcohol' },
  { id: 'GymPlan', area: 'health', icon: 'walk', name: 'Gym era', line: 'A weekly plan and sets to tick.', words: 'workout exercise gym' },
  { id: 'Body', area: 'health', icon: 'moon', name: 'Recharge', line: 'Sleep and steps.', words: 'sleep steps health connect' },
  { id: 'Fast', area: 'health', icon: 'moon', name: 'Fasting', line: 'Ekadashi, Purnima or your own.', words: 'fast vrat' },
  { id: 'Salon', area: 'health', icon: 'face', name: 'Fresh cuts', line: 'Haircuts and when the next is due.', words: 'haircut barber salon' },
  { id: 'Sick', area: 'health', icon: 'temp', name: 'I feel sick', line: 'Symptoms, temperature, what you took.', words: 'fever ill' },
  { id: 'Emergency', area: 'health', icon: 'cross', name: 'Emergency card', line: 'Blood group, allergies, who to call.', words: 'sos blood' },
  { id: 'PrivateLog', area: 'health', icon: 'lock', name: 'Private log', line: 'Opens with your phone lock.', quiet: true },

  { id: 'Decks', area: 'learn', icon: 'learn', name: 'The shelf', line: 'Gita, Krishna, power, personality. Two minutes a lesson.', words: 'deck book books lesson gita krishna laws power stoic habits personality wisdom library' },
  { id: 'Journal', area: 'learn', icon: 'pen', name: 'Journal', line: 'A page a day.', words: 'diary' },
  { id: 'Stories', area: 'learn', icon: 'pen', name: 'Stories', line: 'The stories you keep telling.', words: 'kisse kissa stories tell share' },
  { id: 'Memories', area: 'learn', icon: 'heart', name: 'Memories', line: 'Small moments worth keeping.', words: 'moments remember photos' },
  { id: 'Mood', area: 'learn', icon: 'face', name: 'Mood', line: 'Your mood month at a glance.', words: 'feelings' },
  { id: 'Words', area: 'learn', icon: 'doc', name: 'Word drop', line: 'A new word each day.', words: 'vocabulary' },
  { id: 'Dictionary', area: 'learn', icon: 'find', name: 'Word bank', line: 'The words you kept.', words: 'dictionary vocabulary' },
  { id: 'Meditate', area: 'learn', icon: 'moon', name: 'Zen mode', line: 'Breathing and meditation timers.', words: 'meditate breathe calm' },
  { id: 'Manifest', area: 'learn', icon: 'grow', name: 'Manifest it', line: 'Say what you want, daily.', words: 'affirmations' },
  { id: 'VisionBoard', area: 'learn', icon: 'draw', name: 'Vision board', line: 'Pictures of where you are going.', words: 'dreams pictures' },
  { id: 'Goals', area: 'learn', icon: 'flag', name: 'Big W’s', line: 'Goals with progress.', words: 'goals wins' },
  { id: 'Reading', area: 'learn', icon: 'learn', name: 'Reading era', line: 'The books you are on.', words: 'books' },
  { id: 'Grow', area: 'learn', icon: 'grow', name: 'Level up', line: 'Skills you are building.', words: 'skills learn' },
  { id: 'ScreenTime', area: 'learn', icon: 'laptop', name: 'Screen time', line: 'Minutes per app, with limits. Scroll lock for Reels and Shorts.', words: 'phone usage apps scroll lock reels shorts limit doomscroll' },
  { id: 'Report', area: 'learn', icon: 'chart', name: 'The recap', line: 'Your week and month in one page.', words: 'report weekly stats' },

  { id: 'Gadgets', area: 'stuff', icon: 'laptop', name: 'Tech flex', line: 'Gadgets, bills and warranties.', words: 'warranty bills tech' },
  { id: 'Supplies', area: 'stuff', icon: 'bag', name: 'Refill radar', line: 'Things that run out.', words: 'groceries refill stock' },
  { id: 'Wardrobe', area: 'stuff', icon: 'shirt', name: 'The drip', line: 'Your wardrobe and the wash.', words: 'clothes laundry' },
  { id: 'Outfit', area: 'stuff', icon: 'shirt', name: 'Fit check', line: 'Outfits and what you wore.', words: 'outfits clothes' },
  { id: 'Lists', area: 'stuff', icon: 'list', name: 'Shopping and wishlist', line: 'Lists you tick off.', words: 'shopping buy wishlist' },
  { id: 'Packing', area: 'stuff', icon: 'case', name: 'Packing', line: 'Trip lists you reuse.', words: 'trip travel bag' },
  { id: 'Home', area: 'stuff', icon: 'house', name: 'Adulting', line: 'Home jobs, service and bills.', words: 'home bills chores' },
  { id: 'CarCheck', area: 'stuff', icon: 'car', name: 'Car check', line: 'Service, parts and fuel logs.', words: 'car service' },
  { id: 'Vault', area: 'stuff', icon: 'lock', name: 'The vault', line: 'IDs and documents, encrypted.', words: 'documents ids papers passport' },

  { id: 'Search', area: 'app', icon: 'find', name: 'Search', line: 'Find any screen or anything you saved.', core: true },
  { id: 'Inbox', area: 'app', icon: 'bell', name: 'Inbox', line: 'Every ping lands here too.', core: true, words: 'notifications missed bell' },
  { id: 'Pings', area: 'app', icon: 'bell', name: 'Pings', line: 'Pick what buzzes.', core: true, words: 'notifications alerts' },
  { id: 'Yours', area: 'app', icon: 'check', name: 'Your Betterish', line: 'Switch off what you do not use.', core: true, words: 'hide features switches' },
  { id: 'Tour', area: 'app', icon: 'pin', name: 'Take the tour', line: 'A quick map of the app.', core: true, words: 'help guide' },
  { id: 'Settings', area: 'app', icon: 'gear', name: 'Settings', line: 'Theme, app lock, backup.', core: true, words: 'theme dark mode appearance lock backup export' },
];

const BY_ID = new Map(FEATURES.map((f) => [f.id, f]));

export const featureOf = (id: string): Feature | undefined => BY_ID.get(id);

/** True when a person may switch this place off. */
export const canHide = (id: string): boolean => { const f = BY_ID.get(id); return !!f && !f.core; };

/** The places still switched on, in catalog order. Unknown ids in `off` are ignored. */
export function visible(off: readonly string[]): Feature[] {
  const gone = new Set(off.filter(canHide));
  return FEATURES.filter((f) => !gone.has(f.id));
}

/** True when the screen `id` is switched on. A screen that is not in the catalog is always on. */
export const isOn = (off: readonly string[], id: string): boolean => !(canHide(id) && off.includes(id));

/** The More page: each area with its switched-on places. Empty areas are left out. */
export function sections(off: readonly string[]): { area: Area; label: string; items: Feature[] }[] {
  const on = visible(off);
  return AREAS.map((a) => ({ area: a.key, label: a.label, items: on.filter((f) => f.area === a.key) })).filter((s) => s.items.length > 0);
}

const DAY_SEED = (day: string): number => { let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

/**
 * Today's tip: one switched-on place the person has never opened and has not waved away.
 * The same all day, a different one tomorrow. Null when tips are off or nothing is left.
 */
export function tipFor(d: { off: readonly string[]; opened: Readonly<Record<string, number>>; skipped: readonly string[]; tips: boolean }, day: string): Feature | null {
  if (!d.tips) return null;
  const pool = visible(d.off).filter((f) => !f.core && !f.quiet && !(f.id in d.opened) && !d.skipped.includes(f.id));
  return pool.length === 0 ? null : pool[DAY_SEED(day) % pool.length]!;
}

export const PIN_MAX = 6;

/** The shortcuts row: pins first, then the places opened most recently, up to `max`, switched-off ones left out. */
export function shortcuts(d: { off: readonly string[]; pins: readonly string[]; opened: Readonly<Record<string, number>> }, max = PIN_MAX): Feature[] {
  const recent = Object.entries(d.opened).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const ids = [...new Set([...d.pins, ...recent])].filter((id) => isOn(d.off, id) && BY_ID.has(id) && BY_ID.get(id)!.area !== 'app' && !(BY_ID.get(id)!.quiet && !d.pins.includes(id)));
  return ids.slice(0, max).map((id) => BY_ID.get(id)!);
}
