/** The index of screens: every tour feature that opens a real screen, plus the five tab roots and a few more. */
import { FEATURES, visible } from '@/features/discover/catalog';
import { TOUR } from '@/features/shell/tour';
import { TABS, TAB_ROOTS } from '@/lib/routes';
import type { Item } from './logic';
import type { IconName } from '@/ui/icon';

const TAB_TARGETS: readonly string[] = Object.keys(TAB_ROOTS);

/** Words people type that the tour copy does not say. They are searched, never shown. */
const ALIASES: Record<string, string> = {
  Water: 'drink hydrate glass tank',
  Medicine: 'pills meds tablets doses',
  Settings: 'theme dark mode appearance colours lock backup export',
  Pings: 'notifications alerts buzz',
  Inbox: 'notifications missed bell',
  Calendar: 'events plans flights birthdays',
  Notes: 'notebook checklist',
  Todo: 'tasks to do',
  Tasks: 'reminders',
  Streak: 'flame habit',
  Alarms: 'wake up clock',
  Vault: 'documents ids papers',
  Gadgets: 'warranty bills tech',
  Journal: 'diary mood',
  Wardrobe: 'clothes outfits',
};

const TAB_LINES: Record<string, string> = {
  Main: 'Habits, the day ring and your flame.',
  People: 'Your people, calls and birthdays.',
  Health: 'Water, medicine, gym and sleep.',
  Cards: 'Journal, words, flash cards and goals.',
  Things: 'Gadgets, supplies, wardrobe and lists.',
  More: 'Every screen in one grid.',
};

const cache = new Map<string, Item[]>();

/** Screens to find by name: every switched-on catalog place and the tab roots. Cached per switched-off list. */
export function screenItems(off: readonly string[] = []): Item[] {
  const id = [...off].sort().join(',');
  const hit = cache.get(id);
  if (hit) return hit;
  // The tour line for a place, so words from the old tour copy still find it.
  const tour = new Map<string, string>();
  for (const step of TOUR) for (const f of step.features) tour.set(f.to, `${tour.get(f.to) ?? ''} ${f.name} ${f.line}`.trim());
  const out: Item[] = [];
  const add = (title: string, sub: string, icon: IconName, to: string, extra = '') => {
    out.push({ key: `screen:${to}:${title}`, kind: 'screen', title, body: `${sub} ${ALIASES[to] ?? ''} ${tour.get(to) ?? ''} ${extra}`.trim(), sub, icon, to, at: 0 });
  };
  for (const t of TABS) add(t.label, TAB_LINES[t.root] ?? '', t.icon, t.root);
  for (const f of visible(off)) if (!f.quiet) add(f.name, f.line, f.icon, f.id, f.words);
  // Tour rows that open a screen the catalog does not list (New habit, Brief) stay findable.
  const listed = new Set<string>([...FEATURES.map((f) => f.id), ...TAB_TARGETS]);
  const seen = new Set<string>();
  for (const step of TOUR) {
    for (const f of step.features) {
      if (listed.has(f.to) || seen.has(f.to)) continue;
      seen.add(f.to);
      add(f.name, f.line, f.icon, f.to);
    }
  }
  cache.set(id, out);
  return out;
}

/** The chips under an empty search: the screens people open most. */
export const QUICK: readonly { label: string; to: string }[] = [
  { label: 'Water', to: 'Water' },
  { label: 'Medicine', to: 'Medicine' },
  { label: 'Calendar', to: 'Calendar' },
  { label: 'Notes', to: 'Notes' },
  { label: 'Pings', to: 'Pings' },
  { label: 'Theme', to: 'Settings' },
];
