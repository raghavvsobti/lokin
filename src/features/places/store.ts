import { newId } from '@/lib/id';
import { persisted } from '@/lib/store';
import type { Ms } from '@/lib/time';

import type { Spot } from './logic';

export type PlaceKind = 'Home' | 'Work' | 'Spot';
export type Place = Spot & { id: string; label: string; kind: PlaceKind; address: string };

/** Saved places and the last spot the map looked at. Stays on this phone. */
export type PlacesData = { saved: Place[]; last: (Spot & { zoom: number }) | null };

export type PlacesActions = {
  /** Home and Work hold one place each: saving again moves it. */
  save: (p: Omit<Place, 'id'>) => Place;
  remove: (id: string) => void;
  setLast: (s: Spot & { zoom: number }) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    places: PlacesData;
  }
}

export const empty = (): PlacesData => ({ saved: [], last: null });

/** Sample places for the demo switch: a home in Bandra and an office in BKC, Mumbai. */
export const seed = (_at: Ms): PlacesData => ({
  saved: [
    { id: 'home', kind: 'Home', label: 'Home', address: 'Hill Road, Bandra West', lat: 19.0544, lng: 72.8296 },
    { id: 'work', kind: 'Work', label: 'Work', address: 'G Block, Bandra Kurla Complex', lat: 19.0669, lng: 72.8693 },
  ],
  last: { lat: 19.0544, lng: 72.8296, zoom: 14 },
});

export const usePlaces = persisted('places', {
  version: 2,
  empty,
  seed,
  actions: (set, get): PlacesActions => ({
    save: (p) => {
      const old = p.kind === 'Spot' ? undefined : get().saved.find((x) => x.kind === p.kind);
      const rec: Place = { ...p, id: old?.id ?? newId() };
      set((s) => ({ saved: old ? s.saved.map((x) => (x.id === rec.id ? rec : x)) : [...s.saved, rec] }));
      return rec;
    },
    remove: (id) => set((s) => ({ saved: s.saved.filter((x) => x.id !== id) })),
    setLast: (last) => set({ last }),
  }),
});
