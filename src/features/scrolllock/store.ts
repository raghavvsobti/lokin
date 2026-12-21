import { persisted } from '@/lib/store';

import { FEEDS, LIMIT_MAX, LIMIT_MIN, type LockSettings, type Mode } from './logic';

export type ScrollLockData = LockSettings;
export type ScrollLockActions = {
  setOn: (on: boolean) => void;
  setLimit: (limit: number) => void;
  setCounter: (counter: boolean) => void;
  setFeed: (key: string, on: boolean) => void;
  setMode: (mode: Mode) => void;
  setShared: (shared: boolean) => void;
  setLookup: (lookup: boolean) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    scrolllock: ScrollLockData;
  }
}

/** Off until switched on. 30 a day, strict, the count showing, every feed watched, friends' videos and look-ups let through. */
export const empty = (): ScrollLockData => ({ on: false, limit: 30, counter: true, feeds: Object.fromEntries(FEEDS.map((f) => [f.key, true])), mode: 'strict', shared: true, lookup: true });

/** Sample data: still off, with a tighter limit to show the setting is yours to pick. */
export const seed = (): ScrollLockData => ({ ...empty(), limit: 20 });

/**
 * Device only: the lock belongs to this phone. The counts themselves are kept by the service,
 * not here, so they keep counting while lokin is closed.
 */
export const useScrollLock = persisted('scrolllock', {
  version: 3,
  // 3 added the mode and the two ways through. A lock set up before then stays strict.
  migrations: { 3: (old) => ({ ...empty(), ...(old as Partial<ScrollLockData>) }) },
  empty,
  seed,
  sync: 'local',
  actions: (set, get): ScrollLockActions => ({
    setOn: (on) => set({ on }),
    setLimit: (limit) => set({ limit: Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, Math.round(limit))) }),
    setCounter: (counter) => set({ counter }),
    setFeed: (key, on) => set({ feeds: { ...get().feeds, [key]: on } }),
    setMode: (mode) => set({ mode }),
    setShared: (shared) => set({ shared }),
    setLookup: (lookup) => set({ lookup }),
  }),
});
