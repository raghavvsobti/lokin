import { persisted } from '@/lib/store';
import type { Min, Ms } from '@/lib/time';

/** Minutes before a habit starts that the heads-up rings. 0 is off. */
export type HabitLead = 0 | 5 | 10;
export const LEADS: readonly HabitLead[] = [0, 5, 10];

/** The timing of the pings that arrive on their own. A time of `null` means off. */
export type NudgesData = {
  /** Heads-up before each habit starts. */
  habitLead: HabitLead;
  /** The evening journal reminder. */
  journalAt: Min | null;
  /** The morning manifest ping for someone with no session times of their own. */
  manifestAt: Min | null;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    nudges: NudgesData;
  }
}

/** A fresh account: a heads-up 10 minutes ahead, journal at 9 pm, manifest at 7:30 am. */
export const empty = (): NudgesData => ({ habitLead: 10, journalAt: 1260, manifestAt: 450 });

/** Sample: the same shape with the journal a little later. */
export const seed = (_at: Ms): NudgesData => ({ ...empty(), journalAt: 1290 });

export const useNudges = persisted('nudges', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    setHabitLead: (habitLead: HabitLead) => set({ habitLead }),
    setJournalAt: (journalAt: Min | null) => set({ journalAt }),
    setManifestAt: (manifestAt: Min | null) => set({ manifestAt }),
  }),
});
