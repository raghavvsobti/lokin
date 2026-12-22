import { persisted } from '@/lib/store';

/** What was read and kept from the shelf. The lessons themselves ship with the app. */
export type LibraryData = {
  /** Lesson ids read, `gita:2`. */
  read: string[];
  /** Lesson ids kept with the heart. */
  kept: string[];
  /** Deck keys already turned into flash cards. */
  carded: string[];
};

declare module '@/lib/store' {
  interface StoreDataMap {
    library: LibraryData;
  }
}

export const empty = (): LibraryData => ({ read: [], kept: [], carded: [] });
/** Sample: two lessons in, one kept. */
export const seed = (): LibraryData => ({ read: ['gita:0', 'gita:1'], kept: ['gita:1'], carded: [] });

type LibraryActions = {
  markRead: (id: string) => void;
  toggleKept: (id: string) => void;
  markCarded: (key: string) => void;
};

export const useLibrary = persisted('library', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set, get): LibraryActions => ({
    markRead: (id) => { if (!get().read.includes(id)) set((s) => ({ read: [...s.read, id] })); },
    toggleKept: (id) => set((s) => ({ kept: s.kept.includes(id) ? s.kept.filter((x) => x !== id) : [...s.kept, id] })),
    markCarded: (key) => { if (!get().carded.includes(key)) set((s) => ({ carded: [...s.carded, key] })); },
  }),
});
