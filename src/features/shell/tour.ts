import type { HeroSet } from '@/theme/themes';
import type { IconName } from '@/ui/icon';

/** One thing the app does, with the screen that does it. */
export type TourFeature = { icon: IconName; name: string; line: string; to: string };

export type TourStep = {
  id: string;
  /** The hero colour key, so each step wears the current theme. */
  hero: keyof HeroSet;
  icon: IconName;
  kicker: string;
  title: string;
  body: string;
  features: readonly TourFeature[];
};

/**
 * The tour: a welcome page, one chapter per tab, one for settings, then a send-off.
 * Each feature row opens its screen, so the tour doubles as a map of the whole app.
 */
export const TOUR: readonly TourStep[] = [
  {
    id: 'hello', hero: 'pop', icon: 'lock', kicker: 'Welcome',
    title: 'Your whole life, one app.', body: 'Two minutes and you know where everything lives. Tap any row to jump there. Come back here any time from Settings.',
    features: [
      { icon: 'today', name: 'Five tabs at the bottom', line: 'Today, Squad, Glow, Brain and Stash. Each one is a corner of your life.', to: 'Main' },
      { icon: 'plus', name: 'The + on Today', line: 'Add anything fast: a task, a reminder, a habit, water. Type it like you would say it.', to: 'QuickAdd' },
      { icon: 'bell', name: 'The bell', line: 'Every ping lands here too, so a missed one is never gone.', to: 'Inbox' },
      { icon: 'face', name: 'Your initial, top right', line: 'Settings: pings, app lock, themes, backup.', to: 'Settings' },
      { icon: 'lock', name: 'Stays on your phone', line: 'No account, no cloud. Your data lives here and only here.', to: 'Settings' },
    ],
  },
  {
    id: 'today', hero: 'sky', icon: 'today', kicker: 'Today',
    title: 'Tick 3. Light the flame.', body: 'Your day in one screen. Habits sit in time order. Three ticks light the flame and keep your streak alive.',
    features: [
      { icon: 'tick', name: 'Habits and the day ring', line: 'Tap a habit to tick it. The ring fills as you go.', to: 'Main' },
      { icon: 'flag', name: 'Streak', line: 'Rest days never break it. The flame up top shows your count.', to: 'Streak' },
      { icon: 'plus', name: 'New habit', line: 'Pick a time and the days. Add an alarm if you like being yelled at.', to: 'HabitAdd' },
      { icon: 'list', name: 'Tasks and reminders', line: 'One-off things to finish, and nudges at a time or a place.', to: 'Todo' },
      { icon: 'cal', name: 'Calendar', line: 'Events, flights and birthdays on one timeline.', to: 'Calendar' },
      { icon: 'pen', name: 'Notes', line: 'Quick notes, checklists and drawings. Lock the private ones.', to: 'Notes' },
      { icon: 'grow', name: 'Stuck? Shake the phone', line: 'lokin picks one thing for you to do right now.', to: 'Main' },
    ],
  },
  {
    id: 'squad', hero: 'rose', icon: 'people', kicker: 'Squad',
    title: 'Your people, not a contact list.', body: 'Add the few who matter. lokin tells you who you owe a call and never lets you miss a birthday.',
    features: [
      { icon: 'plus', name: 'Add someone', line: 'Pick from your contacts. Set how often you want to talk.', to: 'PersonAdd' },
      { icon: 'call', name: 'Who to ping', line: 'The friend you owe a message, with WhatsApp, Call and Botim one tap away.', to: 'People' },
      { icon: 'gift', name: 'Birthdays', line: 'A wish drafted at midnight. Gift ideas and sizes saved on their page.', to: 'People' },
      { icon: 'people', name: 'Tabs', line: 'Friends, Family, Relatives, Work. One tap filters the lists.', to: 'People' },
      { icon: 'pin', name: 'Where y’all at', line: 'A live map. Drop a pin, save Home and Work, send your spot.', to: 'Map' },
      { icon: 'heart', name: 'Kids', line: 'Birthdays, sizes and school stuff for the little ones.', to: 'Kids' },
    ],
  },
  {
    id: 'glow', hero: 'mint', icon: 'health', kicker: 'Glow',
    title: 'Body stuff, minus the guilt.', body: 'Log in one tap, move on. Nothing here judges you.',
    features: [
      { icon: 'cup', name: 'Water', line: 'Tap a glass. Tilt the phone and the tank sloshes. Set reminders.', to: 'Water' },
      { icon: 'pill', name: 'Medicine', line: 'Doses, times and refills. It pings you when it is time.', to: 'Medicine' },
      { icon: 'cup', name: 'Sip check', line: 'Coffee, tea, drinks. See your caffeine for the day.', to: 'Sips' },
      { icon: 'walk', name: 'Gym era', line: 'A weekly plan, sets you tick off and a rest timer.', to: 'GymPlan' },
      { icon: 'moon', name: 'Recharge', line: 'Log last night’s sleep. Seven nights as stars.', to: 'Body' },
      { icon: 'moon', name: 'Fasting', line: 'Ekadashi, Purnima or your own. Dates worked out, a ping the evening before.', to: 'Fast' },
      { icon: 'temp', name: 'I feel sick', line: 'A sick diary: symptoms, temperature, what you took.', to: 'Sick' },
      { icon: 'cross', name: 'Emergency card', line: 'Blood group, allergies, who to call. Shows even on the lock screen.', to: 'Emergency' },
    ],
  },
  {
    id: 'brain', hero: 'butter', icon: 'learn', kicker: 'Brain',
    title: 'A notebook that talks back.', body: 'Pages for your head: write, learn, breathe and keep the receipts.',
    features: [
      { icon: 'pen', name: 'Journal', line: 'A page a day and a mood check. Only you see it.', to: 'Journal' },
      { icon: 'doc', name: 'Word drop', line: 'A new word each day. Flip the card, keep the good ones.', to: 'Words' },
      { icon: 'clip', name: 'Flash cards', line: 'Make a deck. lokin brings each card back right before you forget it.', to: 'Cards' },
      { icon: 'moon', name: 'Zen mode', line: 'Breathing and meditation timers with a calm orb.', to: 'Meditate' },
      { icon: 'flag', name: 'Big W’s and Reading era', line: 'Goals with progress arcs, and the books you are on.', to: 'Goals' },
      { icon: 'laptop', name: 'Screen time', line: 'Real minutes per app from Android, with daily limits.', to: 'ScreenTime' },
      { icon: 'chart', name: 'The recap', line: 'Your week and month in one page.', to: 'Report' },
    ],
  },
  {
    id: 'stash', hero: 'sand', icon: 'stuff', kicker: 'Stash',
    title: 'The drawer for everything else.', body: 'Stuff you own, stuff to buy and the papers you never find in time.',
    features: [
      { icon: 'laptop', name: 'Tech flex', line: 'Gadgets with bills and warranty dates. A ping before one runs out.', to: 'Gadgets' },
      { icon: 'bag', name: 'Refill radar', line: 'Things that run out, and when to buy again.', to: 'Supplies' },
      { icon: 'shirt', name: 'The drip', line: 'Your wardrobe and outfits, with what you wore where.', to: 'Wardrobe' },
      { icon: 'list', name: 'Shopping and wishlist', line: 'Lists you tick off with a satisfying strike.', to: 'Lists' },
      { icon: 'case', name: 'Packing', line: 'Trip lists you reuse.', to: 'Packing' },
      { icon: 'house', name: 'Adulting', line: 'Home and car jobs: service, filters, bills.', to: 'Home' },
      { icon: 'lock', name: 'The vault', line: 'IDs and documents, behind your fingerprint.', to: 'Vault' },
    ],
  },
  {
    id: 'yours', hero: 'pop', icon: 'gear', kicker: 'Make it yours',
    title: 'Your pings. Your colours.', body: 'All of it lives in Settings: tap your initial, top right.',
    features: [
      { icon: 'bell', name: 'Pings', line: 'Pick what buzzes. "Send a test ping" checks they reach you.', to: 'Pings' },
      { icon: 'moon', name: 'Quiet hours', line: 'No buzzing while you sleep.', to: 'Settings' },
      { icon: 'clock', name: 'Wake-up calls', line: 'Real alarms, set from your habits.', to: 'Alarms' },
      { icon: 'finger', name: 'App lock', line: 'Fingerprint every time you open lokin.', to: 'Settings' },
      { icon: 'draw', name: 'Theme', line: 'Bodega, Matcha, Blueprint, Bubblegum, Newsprint. Light or dark.', to: 'Settings' },
      { icon: 'save', name: 'Export everything', line: 'One file with all your data. Keep a backup.', to: 'Settings' },
    ],
  },
  {
    id: 'go', hero: 'mint', icon: 'check', kicker: 'You are set',
    title: 'Start small. Tick one thing.', body: 'Add one habit and one person today. The rest fills in as you go. This tour lives in Settings, "Take the tour".',
    features: [
      { icon: 'plus', name: 'Add your first habit', line: 'Water, a walk, ten pages. One is enough.', to: 'HabitAdd' },
      { icon: 'people', name: 'Add your first person', line: 'The one you keep meaning to call.', to: 'PersonAdd' },
    ],
  },
];
