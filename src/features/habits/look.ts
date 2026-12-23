import { persisted, type Full } from '@/lib/store';
import type { Ms } from '@/lib/time';

/** Who moves along the road on The grind. The bike, auto and rocket are bought with Spark. */
export type Traveler = 'car' | 'flick' | 'runner' | 'bike' | 'auto' | 'rocket';
export const TRAVELERS: readonly Traveler[] = ['car', 'flick', 'runner', 'bike', 'auto', 'rocket'];
/** What a finished stop shows. The star and the heart are bought with Spark. */
export type DoneMark = 'flame' | 'check' | 'star' | 'heart';
export const MARKS: readonly DoneMark[] = ['flame', 'check', 'star', 'heart'];

/** How the day is drawn on a phone: a road across the whole screen, a road beside cards, or bands of sky. */
export type RoadKind = 'full' | 'side' | 'bands';
export const ROADS: readonly RoadKind[] = ['full', 'side', 'bands'];
/** The road a saved look asks for. Anything missing or unknown is the full road. */
export const roadOf = (x: string | null | undefined): RoadKind => ((ROADS as readonly string[]).includes(x ?? '') ? (x as RoadKind) : 'full');

/** How The grind looks. A matter of taste, so it syncs with the rest. */
export type GrindLook = {
  traveler: Traveler; mark: DoneMark;
  /** Looks bought in the Spark shop and worn now. Null is the plain one. Missing on older saves. */
  sky?: string | null; sound?: string | null; confetti?: string | null; theme?: string | null;
  /** Missing on older saves, which reads as the full road. */
  road?: RoadKind;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    grind: GrindLook;
  }
}

export const empty = (): Full<GrindLook> => ({ traveler: 'car', mark: 'flame', sky: null, sound: null, confetti: null, theme: null, road: 'full' });

/** Sample: the same plain look a new person gets. */
export const seed = (_at: Ms): GrindLook => ({ traveler: 'car', mark: 'flame', sky: null, sound: null, confetti: null, theme: null, road: 'full' });

export const useGrindLook = persisted('grind', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    setTraveler: (traveler: Traveler) => set({ traveler }),
    setRoad: (road: RoadKind) => set({ road }),
    setMark: (mark: DoneMark) => set({ mark }),
    /** Wear a bought look. `slot` is sky, sound, confetti or theme. Null puts the plain one back. */
    wear: (slot: 'sky' | 'sound' | 'confetti' | 'theme', id: string | null) => set({ [slot]: id }),
  }),
});
