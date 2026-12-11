import { newId } from '@/lib/id';
import { persisted } from '@/lib/store';
import type { Ms } from '@/lib/time';

import type { Geo, Spot } from './logic';

export type PlaceKind = 'Home' | 'Work' | 'Spot';
export type Place = Spot & { id: string; label: string; kind: PlaceKind; address: string };

/** Saved places, the last spot the map looked at, and the cached position of each friend's saved city (key from `geoKey`). Stays on this phone. */
export type PlacesData = { saved: Place[]; last: (Spot & { zoom: number }) | null; geo: Geo };

export type PlacesActions = {
  /** Home and Work hold one place each: saving again moves it. */
  save: (p: Omit<Place, 'id'>) => Place;
  remove: (id: string) => void;
  setLast: (s: Spot & { zoom: number }) => void;
  /** Remember where a friend's city is, so it is looked up once. */
  setGeo: (key: string, at: Spot) => void;
  /** Forget cached cities nobody uses any more. */
  pruneGeo: (keep: readonly string[]) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    places: PlacesData;
  }
}

export const empty = (): PlacesData => ({ saved: [], last: null, geo: {} });

/** Sample places for the demo switch: a home in Bandra and an office in BKC, Mumbai. */
export const seed = (_at: Ms): PlacesData => ({
  saved: [
    { id: 'home', kind: 'Home', label: 'Home', address: 'Hill Road, Bandra West', lat: 19.0544, lng: 72.8296 },
    { id: 'work', kind: 'Work', label: 'Work', address: 'G Block, Bandra Kurla Complex', lat: 19.0669, lng: 72.8693 },
  ],
  last: { lat: 19.0544, lng: 72.8296, zoom: 14 },
  geo: {},
});

export const usePlaces = persisted('places', {
  version: 3,
  empty,
  seed,
  // v3 adds the friend city cache.
  migrations: { 3: (old) => ({ ...old, geo: old.geo && typeof old.geo === 'object' ? old.geo : {} }) },
  actions: (set, get): PlacesActions => ({
    save: (p) => {
      const old = p.kind === 'Spot' ? undefined : get().saved.find((x) => x.kind === p.kind);
      const rec: Place = { ...p, id: old?.id ?? newId() };
      set((s) => ({ saved: old ? s.saved.map((x) => (x.id === rec.id ? rec : x)) : [...s.saved, rec] }));
      return rec;
    },
    remove: (id) => set((s) => ({ saved: s.saved.filter((x) => x.id !== id) })),
    setLast: (last) => set({ last }),
    setGeo: (key, at) => set((s) => ({ geo: { ...s.geo, [key]: { lat: at.lat, lng: at.lng } } })),
    pruneGeo: (keep) => set((s) => {
      const stale = Object.keys(s.geo).filter((k) => !keep.includes(k));
      return stale.length ? { geo: Object.fromEntries(Object.entries(s.geo).filter(([k]) => keep.includes(k))) } : {};
    }),
  }),
});
