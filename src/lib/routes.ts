import { router } from 'expo-router';

/**
 * Every screen is named after its artboard on the design canvas
 * (design/screens/<Name>.dc.html). Tab roots get short paths.
 */
export const TAB_ROOTS = {
  Main: '/',
  People: '/squad',
  Health: '/glow',
  Cards: '/brain',
  Things: '/stash',
  More: '/more',
} as const;

export type TabKey = 'today' | 'people' | 'health' | 'learn' | 'stuff' | 'more';

export const TABS: { key: TabKey; label: string; icon: 'today' | 'people' | 'health' | 'learn' | 'stuff' | 'list'; root: keyof typeof TAB_ROOTS }[] = [
  { key: 'today', label: 'Today', icon: 'today', root: 'Main' },
  { key: 'people', label: 'Squad', icon: 'people', root: 'People' },
  { key: 'health', label: 'Glow', icon: 'health', root: 'Health' },
  { key: 'learn', label: 'Brain', icon: 'learn', root: 'Cards' },
  { key: 'stuff', label: 'Stash', icon: 'stuff', root: 'Things' },
  { key: 'more', label: 'More', icon: 'list', root: 'More' },
];

/** Every screen a notification, deep link or `go()` may open, by artboard name. */
export const ROUTES: readonly string[] = [
  'Main', 'People', 'Health', 'Cards', 'Things', 'More', 'Yours', 'Ai', 'Decks', 'Lesson',
  'AlarmEdit', 'Alarms', 'Body', 'Boost', 'Brief', 'Calendar', 'CarCheck', 'Capsule', 'CheckIn', 'ContactSwipe', 'DayPlans', 'Do', 'GrindPast', 'Memories', 'MemoryEdit', 'Pixels', 'Spark', 'SparkShelf', 'SparkShop', 'Stories', 'Story', 'StoryEdit', 'Roulette', 'CarLogAdd', 'CarPart', 'CardAdd', 'Celebrate',
  'ClothAdd', 'ClothItem', 'ClothPhotos', 'Dictionary', 'DocAdd', 'Emergency', 'EventAdd', 'Exercise', 'ExercisePick',
  'Fast', 'First', 'FitAdd', 'GadgetAdd', 'GadgetItem', 'Gadgets', 'GoalAdd', 'Goals', 'Grow', 'GymDay', 'GymPlan',
  'GymPlanEdit', 'Habit', 'HabitAdd', 'Home', 'HomeAdd', 'Inbox', 'Journal', 'Kids', 'ListAdd', 'Lists', 'Login',
  'Manifest', 'ManifestAdd', 'ManifestPing', 'ManifestSession', 'Map', 'MedAdd', 'Medicine', 'Meditate', 'MeditateAdd',
  'MeditatePlay', 'Midnight', 'Modes', 'Mood', 'NoteDraw', 'NoteEdit', 'NoteList', 'Notes', 'Onboard', 'Outfit', 'Packing',
  'Passphrase', 'Person', 'PersonAdd', 'Pings', 'PrivateAdd', 'PrivateLog', 'PrivateTracker', 'QuickAdd', 'Reading', 'RecapPing', 'RemindEdit', 'Report', 'Routine',
  'Salon', 'SalonAdd', 'SalonVisit', 'ScreenTime', 'Settings', 'Setup', 'Sick', 'SignIn', 'SipAdd', 'Sips', 'Streak', 'Supplies',
  'Search', 'SupplyAdd', 'SupplyItem', 'Tasks', 'Todo', 'TodoEdit', 'Tour', 'Vault', 'VisionBoard', 'Wardrobe', 'Water', 'Widget',
  'WordCheck', 'Words',
];

/**
 * The tab roots by the names people see on the tab bar (Today, Squad, Glow, Brain, Stash). Links
 * written with these names open the same pages as the canvas names (Main, People, Health, ...).
 */
export const TAB_ALIASES: Readonly<Record<string, string>> = {
  Today: '/',
  Squad: '/squad',
  Glow: '/glow',
  Brain: '/brain',
  Stash: '/stash',
};

/** True when `name` is a screen. */
export function isRoute(name: string): boolean {
  return ROUTES.includes(name) || name in TAB_ALIASES;
}

/** Screens that show one record. Opened without an `id` they open their list instead, never "the first one". */
export const LIST_OF: Readonly<Record<string, string>> = {
  Person: 'People', SupplyItem: 'Supplies', GadgetItem: 'Gadgets', ClothItem: 'Wardrobe', CarPart: 'CarCheck',
  SalonVisit: 'Salon', NoteEdit: 'Notes', ManifestSession: 'Manifest', MeditatePlay: 'Meditate', Habit: 'Streak',
};

/**
 * Where a detail screen opened without an id should go instead (a link, a widget, a notification):
 * its list. Null when the screen is fine as it is.
 */
export function listFallback(pathname: string, params: Record<string, unknown>): string | null {
  const name = pathname.replace(/^\//, '').split('/')[0] ?? '';
  const list = LIST_OF[name];
  const id = params.id;
  return list && !(typeof id === 'string' && id.length > 0) ? path(list) : null;
}

/** Screens a person can reach before they finish signing in. */
export const OPEN_ROUTES: readonly string[] = ['Login', 'Setup', 'Passphrase', 'SignIn'];

export type SettingsLike = { mode: 'none' | 'local' | 'google' | 'cloud'; onboarded: boolean; onboarding: { step: string | null } | null };

/**
 * Where the Gate must send a person, or null to leave them where they are.
 * `segment` is the first URL segment ('' or 'index' for Today).
 */
export function decideRoute(s: SettingsLike, segment: string): string | null {
  const seg = segment || 'index';
  const signedIn = s.mode !== 'none';
  if (!signedIn) return OPEN_ROUTES.includes(seg) ? null : '/Login';
  if (!s.onboarded) {
    // PersonAdd is reachable from the birthdays step ("Add a birthday") and returns to it.
    if (seg === 'Onboard' || seg === 'Setup' || seg === 'PersonAdd') return null;
    return s.onboarding?.step === 'perms' ? '/Setup' : '/Onboard';
  }
  if (seg === 'Login' || seg === 'Onboard') return '/';
  return null;
}

/** Path for a screen named like its artboard, e.g. path('ManifestSession') -> '/ManifestSession'. */
export function path(name: string): string {
  return (TAB_ROOTS as Record<string, string>)[name] ?? TAB_ALIASES[name] ?? `/${name}`;
}

const lower = (s: string) => s.toLowerCase();

/**
 * The page a typed or old web address means, for addresses no screen matches: `/People`,
 * `/Squad`, `/person?id=..` (any case). Null when it names no screen.
 */
export function resolveAddress(pathname: string): string | null {
  const name = pathname.replace(/^\/+|\/+$/g, '').split('/')[0] ?? '';
  if (!name) return null;
  const names = [...Object.keys(TAB_ROOTS), ...Object.keys(TAB_ALIASES), ...ROUTES];
  const hit = names.find((n) => lower(n) === lower(name));
  if (hit) return path(hit);
  const root = Object.values(TAB_ROOTS).find((p) => lower(p) === `/${lower(name)}`);
  return root ?? null;
}

type NavState = { index?: number; routes: { name: string; state?: NavState }[] };
let readState: (() => NavState | undefined) | null = null;

/** The root layout hands over a way to read the open screens, so a tab can find its own page among them. */
export function setNavReader(read: (() => NavState | undefined) | null): void {
  readState = read;
}

/** The names of the open screens, oldest first. Null before the navigator is ready. */
export function openScreens(): string[] | null {
  let s = readState?.();
  // Expo Router wraps the stack in one `__root` route.
  while (s && s.routes.length === 1 && s.routes[0]?.name === '__root' && s.routes[0].state) s = s.routes[0].state;
  return s ? s.routes.map((r) => r.name) : null;
}

const screenOf = (p: string): string => (p === '/' ? 'index' : p.slice(1));

/**
 * What a jump to a tab root does, given the open screens. A root that is already open comes back
 * (`pop`): the screens above it close. From another tab's root the new one takes its place
 * (`replace`), so tab roots never pile up. Otherwise it opens on top (`push`). Today sits at the
 * bottom of everything, so going there always returns to it.
 */
export function rootMove(open: readonly string[] | null, p: string): 'pop' | 'replace' | 'push' {
  if (!open || open.length === 0) return 'push';
  const target = screenOf(p);
  if (open.includes(target) || target === 'index') return 'pop';
  const top = open[open.length - 1] ?? '';
  return top !== 'index' && `/${top}` in reverseRoots ? 'replace' : 'push';
}

/** Open a screen by artboard name. A tab root that is already open comes back; it is never opened twice. */
export function go(name: string, params?: Record<string, string>) {
  const list = LIST_OF[name];
  if (list && !params?.id) return go(list);
  const p = path(name);
  if (!(p in reverseRoots)) { router.push({ pathname: p, params } as never); return; }
  const open = openScreens();
  // Before the navigator is ready there is nothing to look through.
  if (!open) { router.navigate(p as never); return; }
  const move = rootMove(open, p);
  const r = router as typeof router & { dismissTo?: (href: never) => void };
  if (move === 'pop' && r.dismissTo) r.dismissTo(p as never);
  else if (move === 'replace') router.replace(p as never);
  else router.push(p as never);
}

/**
 * Back to a tab's root page, from anywhere in that section (a person, a habit, a gadget): the
 * screens above the root close. With no root in the history, the root replaces the current screen.
 */
export function goTabRoot(name: string) {
  const p = path(name);
  const r = router as typeof router & { dismissTo?: (href: never) => void };
  if (r.dismissTo) r.dismissTo(p as never);
  else router.navigate(p as never);
}

const reverseRoots = Object.fromEntries(Object.values(TAB_ROOTS).map((v) => [v, true]));

/** Go back, or to a fallback screen when there is no history (deep link, cold start). */
export function back(fallback = 'Main') {
  if (router.canGoBack()) router.back();
  else router.replace(path(fallback) as never);
}
