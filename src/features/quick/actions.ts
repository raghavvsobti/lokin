import { nextSessionParams } from '@/features/manifest/actions';
import { newId } from '@/lib/id';

import { QUICK_META, type QuickMeta } from './catalog';
import { logCoffee, logSalon, logWater, type Logged } from './stores';

export { linkFor } from './catalog';

/** Where a quick action lands, and what to say. `undo` is set when it wrote something. */
export type QuickResult = { toast?: string; to: string; params?: Record<string, string>; undo?: () => void };

export type QuickAction = QuickMeta & { run: () => QuickResult };

const open = (to: string, params?: Record<string, string>): QuickResult => ({ to, params });
const logged = (l: Logged, to: string): QuickResult => ({ toast: l.toast, undo: l.undo, to });

const RUN: Record<string, () => QuickResult> = {
  note: () => open('NoteEdit', { id: newId(), new: '1' }),
  task: () => open('TodoEdit'),
  reminder: () => open('RemindEdit'),
  memory: () => open('MemoryEdit'),
  story: () => open('StoryEdit'),
  manifest: () => {
    const next = nextSessionParams();
    return next ? open('ManifestSession', next) : { toast: 'No manifest session left today.', to: 'Manifest' };
  },
  zen: () => open('Meditate'),
  water: () => logged(logWater(), 'Water'),
  mood: () => open('Mood'),
  coffee: () => logged(logCoffee(), 'Sips'),
  alcohol: () => open('Sips'),
  haircut: () => logged(logSalon('Haircut'), 'Salon'),
  beard: () => logged(logSalon('Beard trim'), 'Salon'),
  checkin: () => open('CheckIn'),
  habit: () => open('Routine'),
  ai: () => open('Ai', { talk: '1' }),
  search: () => open('Search'),
};

/** The one list. The in-app grid, the launcher shortcuts and both widgets all read it. */
export const QUICK_ACTIONS: readonly QuickAction[] = QUICK_META.map((m) => ({ ...m, run: RUN[m.id] ?? (() => open('Main')) }));

/** The action with this id, or undefined for anything else (a stranger's link, a stale shortcut). */
export function findAction(id: unknown): QuickAction | undefined {
  return typeof id === 'string' ? QUICK_ACTIONS.find((a) => a.id === id) : undefined;
}
