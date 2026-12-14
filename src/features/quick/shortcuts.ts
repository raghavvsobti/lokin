import { findAction } from './actions';

/** The four launcher shortcuts, in order. Android recommends at most four. */
export const SHORTCUT_IDS = ['water', 'task', 'note', 'zen'] as const;

/** The icon name a shortcut uses. `app.json` (expo-quick-actions `androidIcons`) makes one for each. */
export const shortcutIcon = (id: string): string => `shortcut_${id}`;

export type ShortcutItem = { id: string; title: string; icon: string; params: { a: string } };

/** What `QuickActions.setItems` gets. */
export function shortcutItems(): ShortcutItem[] {
  return SHORTCUT_IDS.flatMap((id) => {
    const a = findAction(id);
    return a ? [{ id, title: a.label, icon: shortcutIcon(id), params: { a: id } }] : [];
  });
}
