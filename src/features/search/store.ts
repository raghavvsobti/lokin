import { persisted } from '@/lib/store';
import type { Ms } from '@/lib/time';
import { pushRecent, type Item } from './logic';

/** What a recent keeps: enough to show the row and open the screen again. */
export type Recent = Pick<Item, 'key' | 'kind' | 'title' | 'sub' | 'icon' | 'to' | 'params' | 'seg'> & { openedAt: Ms };

export type SearchData = { recent: Recent[] };

export type SearchActions = {
  /** Remember an opened result. Keeps the last six, each once. */
  opened: (item: Item, at: Ms) => void;
  clear: () => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    search: SearchData;
  }
}

export const empty = (): SearchData => ({ recent: [] });

const screen = (key: string, title: string, sub: string, icon: Recent['icon'], to: string, openedAt: Ms): Recent => ({ key: `screen:${key}`, kind: 'screen', title, sub, icon, to, openedAt });

/** The two screens people look for first, so Recent is not blank on day one. */
export const seed = (at: Ms): SearchData => ({
  recent: [
    screen('Water', 'Water', 'Tap a glass. Tilt the phone and the tank sloshes. Set reminders.', 'cup', 'Water', at),
    screen('Pings', 'Pings', 'Pick what buzzes. "Send a test ping" checks they reach you.', 'bell', 'Pings', at - 1),
  ],
});

/** Device only: what you looked at is nobody else's business. */
export const useSearch = persisted('search', {
  version: 2,
  empty,
  seed,
  sync: 'local',
  actions: (set, get): SearchActions => ({
    opened: (item, at) => {
      const { key, kind, title, sub, icon, to, params, seg } = item;
      set({ recent: pushRecent(get().recent, { key, kind, title, sub, icon, to, params, seg, openedAt: at }) });
    },
    clear: () => set({ recent: [] }),
  }),
});
