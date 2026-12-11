/** The index of screens: every tour feature that opens a real screen, plus the five tab roots and a few more. */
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
};

let cache: Item[] | null = null;

/** Screens to find by name. Built once: the tour content does not change while the app runs. */
export function screenItems(): Item[] {
  if (cache) return cache;
  const seen = new Set<string>();
  const out: Item[] = [];
  const add = (title: string, sub: string, icon: IconName, to: string, extra = '') => {
    const key = `screen:${title.toLowerCase()}|${to}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ key: `screen:${to}:${title}`, kind: 'screen', title, body: `${sub} ${ALIASES[to] ?? ''} ${extra}`.trim(), sub, icon, to, at: 0 });
  };
  for (const t of TABS) add(t.label, TAB_LINES[t.root] ?? '', t.icon, t.root);
  for (const step of TOUR) {
    for (const f of step.features) {
      // A feature that only points at a tab root ("Five tabs at the bottom") is no screen of its own.
      if (TAB_TARGETS.includes(f.to)) continue;
      add(f.name, f.line, f.icon, f.to);
    }
  }
  add('Settings', 'Pings, app lock, themes, backup.', 'gear', 'Settings');
  add('Notifications', 'Every ping lands here too.', 'bell', 'Inbox');
  cache = out;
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
