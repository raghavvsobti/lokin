import { persisted } from '@/lib/store';
import type { Ms } from '@/lib/time';

/** Who moves along the road on The grind. */
export type Traveler = 'runner' | 'car';
export const TRAVELERS: readonly Traveler[] = ['runner', 'car'];
/** What a finished stop shows. */
export type DoneMark = 'flame' | 'check';
export const MARKS: readonly DoneMark[] = ['flame', 'check'];

/** How The grind looks. A matter of taste, so it syncs with the rest. */
export type GrindLook = { traveler: Traveler; mark: DoneMark };

declare module '@/lib/store' {
  interface StoreDataMap {
    grind: GrindLook;
  }
}

export const empty = (): GrindLook => ({ traveler: 'runner', mark: 'flame' });

/** Sample: the car, so both travelers get seen. */
export const seed = (_at: Ms): GrindLook => ({ traveler: 'car', mark: 'flame' });

export const useGrindLook = persisted('grind', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    setTraveler: (traveler: Traveler) => set({ traveler }),
    setMark: (mark: DoneMark) => set({ mark }),
  }),
});
