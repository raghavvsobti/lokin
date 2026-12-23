import { persisted, type Full } from '@/lib/store';
import { now, type Ms } from '@/lib/time';

import { canHide, featureOf, PIN_MAX } from './catalog';

/**
 * What a person has switched off, pinned and opened.
 * `opened` is the last time each place was opened; it stays on this phone.
 */
export type DiscoverData = {
  off: string[]; pins: string[]; opened: Record<string, Ms>; skipped: string[]; tips: boolean;
  /** The first time each place was opened. 0 means it was opened before this was kept. Synced, so Spark pays a first visit once. */
  first?: Record<string, Ms>;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    discover: DiscoverData;
  }
}

export const empty = (): Full<DiscoverData> => ({ off: [], pins: [], opened: {}, skipped: [], tips: true, first: {} });

/** Sample: three pins, and the everyday places already opened so the tip points at something less obvious. */
export const seed = (at: Ms): DiscoverData => ({
  off: [],
  pins: ['Water', 'Todo', 'Calendar'],
  opened: { Water: at - 3_600_000, Todo: at - 7_200_000, Calendar: at - 86_400_000, Medicine: at - 90_000_000, Notes: at - 100_000_000, Journal: at - 110_000_000 },
  skipped: [],
  tips: true,
  first: {},
});

export const useDiscover = persisted('discover', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  local: ['opened'],
  actions: (set) => ({
    /** Switch a place on or off. Core places stay on. Switching off also unpins. */
    setOn: (id: string, on: boolean) => set((s) => {
      if (!canHide(id)) return {};
      const off = on ? s.off.filter((x) => x !== id) : [...new Set([...s.off, id])];
      return { off, pins: on ? s.pins : s.pins.filter((x) => x !== id) };
    }),
    /** Replace the whole switched-off list (onboarding). */
    setOff: (ids: readonly string[]) => set((s) => { const off = [...new Set(ids.filter(canHide))]; return { off, pins: s.pins.filter((p) => !off.includes(p)) }; }),
    /** Pin or unpin. At most PIN_MAX pins; returns false when full. */
    togglePin: (id: string): boolean => {
      let ok = true;
      set((s) => {
        if (s.pins.includes(id)) return { pins: s.pins.filter((x) => x !== id) };
        if (!featureOf(id) || s.pins.length >= PIN_MAX) { ok = false; return {}; }
        return { pins: [...s.pins, id] };
      });
      return ok;
    },
    /** A catalog place was opened. Other screens are ignored. */
    markOpened: (id: string) => set((s) => {
      if (!featureOf(id)) return {};
      const first = s.first ?? {};
      // A place opened before the first time was kept counts as seen long ago.
      const mark = id in first ? first : { ...first, [id]: id in s.opened ? 0 : now() };
      return { opened: { ...s.opened, [id]: now() }, first: mark };
    }),
    /** "Not for me" on a tip: never suggest this place again. */
    skipTip: (id: string) => set((s) => ({ skipped: [...new Set([...s.skipped, id])] })),
    setTips: (tips: boolean) => set({ tips }),
  }),
});
