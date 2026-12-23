import { persisted, type Full } from '@/lib/store';
import type { Ms } from '@/lib/time';

/** Who moves along the road on The grind. The bike, auto and rocket are bought with Spark. */
export type Traveler = 'runner' | 'car' | 'bike' | 'auto' | 'rocket';
export const TRAVELERS: readonly Traveler[] = ['runner', 'car', 'bike', 'auto', 'rocket'];
/** What a finished stop shows. The star and the heart are bought with Spark. */
export type DoneMark = 'flame' | 'check' | 'star' | 'heart';
export const MARKS: readonly DoneMark[] = ['flame', 'check', 'star', 'heart'];

/** How The grind looks. A matter of taste, so it syncs with the rest. */
export type GrindLook = {
  traveler: Traveler; mark: DoneMark;
  /** Looks bought in the Spark shop and worn now. Null is the plain one. Missing on older saves. */
  sky?: string | null; sound?: string | null; confetti?: string | null; theme?: string | null;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    grind: GrindLook;
  }
}

export const empty = (): Full<GrindLook> => ({ traveler: 'runner', mark: 'flame', sky: null, sound: null, confetti: null, theme: null });

/** Sample: the car, so both travelers get seen. */
export const seed = (_at: Ms): GrindLook => ({ traveler: 'car', mark: 'flame', sky: null, sound: null, confetti: null, theme: null });

export const useGrindLook = persisted('grind', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    setTraveler: (traveler: Traveler) => set({ traveler }),
    setMark: (mark: DoneMark) => set({ mark }),
    /** Wear a bought look. `slot` is sky, sound, confetti or theme. Null puts the plain one back. */
    wear: (slot: 'sky' | 'sound' | 'confetti' | 'theme', id: string | null) => set({ [slot]: id }),
  }),
});
