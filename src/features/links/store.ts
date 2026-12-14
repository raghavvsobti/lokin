import { persisted } from '@/lib/store';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';

import { recent } from './logic';

/**
 * What the person answered when the app asked to tick a linked habit, and whether to ask about quiet Zen.
 * `asked`: day to the ids of the habits answered "Not now" that day. `zenEndedOn`: the last day a Zen session finished.
 * `quietOff`: the person chose "Do not ask again" on the Go quiet sheet.
 */
export type LinksData = { asked: Record<Day, string[]>; zenEndedOn: Day | null; quietOff: boolean };

declare module '@/lib/store' {
  interface StoreDataMap {
    links: LinksData;
  }
}

export const empty = (): LinksData => ({ asked: {}, zenEndedOn: null, quietOff: false });

/** Sample: yesterday one habit was answered "Not now", which is forgotten by itself. */
export const seed = (at: Ms): LinksData => ({ asked: { [addDays(dayKey(at), -1)]: ['seed:habit:meditation'] }, zenEndedOn: null, quietOff: false });

export const useLinks = persisted('links', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    /** "Not now": do not ask about this habit again today. Days older than a few are dropped. */
    later: (habitId: string, day: Day = dayKey()) => set((s) => {
      const today = s.asked[day] ?? [];
      if (today.includes(habitId)) return {};
      return { asked: recent({ ...s.asked, [day]: [...today, habitId] }, day) };
    }),
    /** A Zen session finished on this day. */
    zenEnded: (day: Day = dayKey()) => set({ zenEndedOn: day }),
    /** "Do not ask again" on the quiet sheet, or back on. */
    setQuietOff: (quietOff: boolean) => set({ quietOff }),
  }),
});
