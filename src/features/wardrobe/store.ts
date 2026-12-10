import { newId, seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, live, purgeTombstones, remove as tombstone, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { addDays, atMin, dayKey, now, type Day, type Ms } from '@/lib/time';
import { legacySeed, type LegacyCloth, type LegacyFit } from './legacy';

export const CATS = ['Jacket', 'Shirt', 'Jeans', 'Shoes', 'Other'] as const;
export type ClothCat = (typeof CATS)[number];

/** Plural names used on the Wardrobe tiles and the ClothItem sub line. */
export const CAT_PLURAL: Record<ClothCat, string> = { Jacket: 'Jackets', Shirt: 'Shirts', Jeans: 'Jeans', Shoes: 'Shoes', Other: 'Other' };
/** Tile order on the Wardrobe grid. */
export const TILE_ORDER: ClothCat[] = ['Jacket', 'Shoes', 'Jeans', 'Shirt', 'Other'];

/** The seven swatches on the artboard, then more named colors behind "More". */
export const COLORS = [
  { hex: '#34435a', name: 'navy' },
  { hex: '#1d1d1f', name: 'black' },
  { hex: '#f4efe6', name: 'cream' },
  { hex: '#51688a', name: 'denim' },
  { hex: '#b9773f', name: 'brown' },
  { hex: '#8a8a90', name: 'grey' },
  { hex: '#c8371e', name: 'red' },
] as const;

export const MORE_COLORS = [
  { hex: '#ffffff', name: 'white' }, { hex: '#e9dcc3', name: 'beige' }, { hex: '#d9c28f', name: 'sand' }, { hex: '#8a6a3f', name: 'tan' },
  { hex: '#5b3a29', name: 'chocolate' }, { hex: '#556b2f', name: 'olive' }, { hex: '#2f5d3a', name: 'green' }, { hex: '#7fb069', name: 'mint' },
  { hex: '#1e3a8a', name: 'blue' }, { hex: '#8fa6c4', name: 'sky' }, { hex: '#4b3b6b', name: 'purple' }, { hex: '#c9a7d6', name: 'lilac' },
  { hex: '#d6336c', name: 'pink' }, { hex: '#f08a8a', name: 'blush' }, { hex: '#e8590c', name: 'orange' }, { hex: '#f2c94c', name: 'yellow' },
  { hex: '#6b1d2a', name: 'maroon' }, { hex: '#0f766e', name: 'teal' }, { hex: '#b8b8bd', name: 'silver' }, { hex: '#d4af37', name: 'gold' },
  { hex: '#3a3a3c', name: 'charcoal' }, { hex: '#9a4d1a', name: 'rust' }, { hex: '#a3b18a', name: 'sage' }, { hex: '#f4e1d2', name: 'peach' },
] as const;

export const SEASONS = ['Winter', 'Summer', 'Monsoon', 'All year'] as const;
export type Season = (typeof SEASONS)[number];
export const OCCASIONS = ['Office', 'Going out', 'Home', 'Event'] as const;
export const RATINGS = ['Fire', 'Solid', 'Mid'] as const;
export type Rating = (typeof RATINGS)[number];

/** Days a worn piece stays in the wash unless it sets its own. */
export const WASH_DAYS = 3;

export type Cloth = BaseRecord & {
  name: string;
  cat: ClothCat;
  color: string;
  size: string;
  count: number;
  season: Season;
  brand: string;
  photos: MediaRef[];
  /** In the wash until this day, counting the day itself. */
  washUntil: Day | null;
  washDays: number | null;
  boughtOn: Day | null;
  note: string;
  /**
   * Counts an older build kept on the piece, minus what its logged fits already explain. Only
   * pieces migrated from store version 2 have it. Wears and fit checks add to the log, last worn
   * counts when it is later than every logged wear.
   */
  before?: ClothBefore;
};
export type ClothBefore = { wears: number; lastWorn: Ms | null; fitChecks: number };
export type Wear = BaseRecord & { clothId: string; at: Ms; fitId: string | null };
export type Fit = BaseRecord & {
  at: Ms;
  occasion: string;
  clothIds: string[];
  photo: MediaRef | null;
  rating: Rating | null;
  sentToWash: boolean;
  eventId: string | null;
};

type WardrobeData = { items: Cloth[]; wears: Wear[]; fits: Fit[] };

export type FitInput = { at: Ms; occasion: string; clothIds: string[]; photo: MediaRef | null; rating: Rating | null; washIds: string[]; eventId?: string | null };
export type ClothInput = Omit<Cloth, keyof BaseRecord | 'washUntil' | 'washDays' | 'boughtOn' | 'note'> & Partial<Pick<Cloth, 'washDays' | 'boughtOn' | 'note'>>;

type WardrobeActions = {
  add: (c: ClothInput) => string;
  update: (id: string, p: Partial<Omit<Cloth, keyof BaseRecord>>) => void;
  remove: (id: string) => void;
  restore: (id: string) => void;
  setWash: (id: string, until: Day | null) => void;
  wore: (id: string, at?: Ms) => void;
  logFit: (f: FitInput) => string;
  editFit: (id: string, f: FitInput) => void;
  removeFit: (id: string) => void;
  restoreFit: (id: string) => void;
  /** Drop records deleted over 30 days ago. Returns the photos whose pieces went. */
  purge: (at: Ms) => MediaRef[];
};

declare module '@/lib/store' {
  interface StoreDataMap {
    wardrobe: WardrobeData;
  }
}

/** A fresh install: an empty wardrobe. */
export const empty = (): WardrobeData => ({ items: [], wears: [], fits: [] });

const wearsFor = (fitId: string, at: Ms, ids: string[], stamp: Ms): Wear[] => ids.map((clothId) => create<Wear>({ clothId, at, fitId }, stamp));

/** Sample pieces and logged fits from the Wardrobe artboards. Dates are relative to `at`. */
export const seed = (at: Ms): WardrobeData => {
  const today = dayKey(at);
  const mk = (slug: string, name: string, cat: ClothCat, color: string, size: string, count: number, extra: Partial<Cloth> = {}): Cloth => ({
    ...create<Cloth>({ id: seedId('wardrobe', slug), name, cat, color, size, count, season: 'All year', brand: '', photos: [], washUntil: null, washDays: null, boughtOn: null, note: '', ...extra }, at - 30 * 864e5),
  });
  const back = addDays(today, 2);
  const items = [
    mk('bomber', 'Navy bomber', 'Jacket', '#34435a', 'M', 1, { season: 'Winter' }),
    mk('leather', 'Black leather jacket', 'Jacket', '#1d1d1f', 'M', 1, { season: 'Winter' }),
    mk('denimjk', 'Denim jacket', 'Jacket', '#51688a', 'M', 1),
    mk('hoodie', 'Grey hoodie', 'Jacket', '#8a8a90', 'L', 1, { season: 'Winter' }),
    mk('sneakers', 'White sneakers', 'Shoes', '#fafafa', 'UK 9', 1),
    mk('loafers', 'Brown loafers', 'Shoes', '#b9773f', 'UK 9', 1),
    mk('runners', 'Running shoes', 'Shoes', '#8a8a90', 'UK 9', 1),
    mk('boots', 'Black boots', 'Shoes', '#1d1d1f', 'UK 9', 1, { season: 'Winter' }),
    mk('sandals', 'Sandals', 'Shoes', '#b9773f', 'UK 9', 1, { season: 'Summer' }),
    mk('formal', 'Formal shoes', 'Shoes', '#1d1d1f', 'UK 9', 1),
    mk('greyshirt', 'Grey shirt', 'Shirt', '#8a8a90', 'M', 2, { washUntil: back }),
    mk('jeans', 'Jeans', 'Jeans', '#51688a', '32', 2),
    mk('blackjeans', 'Black jeans', 'Jeans', '#1d1d1f', '32', 2, { washUntil: back }),
    mk('lightjeans', 'Light jeans', 'Jeans', '#8fa6c4', '32', 1, { season: 'Summer' }),
    mk('whiteshirt', 'White shirt', 'Shirt', '#f4efe6', 'M', 3),
    mk('linen', 'Linen shirt', 'Shirt', '#e9dcc3', 'M', 2, { season: 'Summer' }),
    mk('check', 'Check shirt', 'Shirt', '#c8371e', 'M', 2),
    mk('tee', 'Black tee', 'Shirt', '#1d1d1f', 'M', 2),
  ];
  const id = (s: string) => seedId('wardrobe', s);
  const fit = (slug: string, when: Ms, occasion: string, ids: string[], rating: Rating): Fit => ({
    ...create<Fit>({ id: id(slug), at: when, occasion, clothIds: ids.map(id), photo: null, rating, sentToWash: false, eventId: null }, when),
  });
  const fits = [
    fit('f3', at, 'Office', ['whiteshirt', 'jeans', 'sneakers'], 'Fire'),
    fit('f2', at - 12 * 864e5, 'Asha’s dinner', ['bomber', 'whiteshirt', 'jeans'], 'Fire'),
    fit('f1', at - 14 * 864e5, 'Office', ['whiteshirt', 'jeans'], 'Solid'),
  ];
  const wears = fits.flatMap((f) => f.clothIds.map((clothId) => ({ ...create<Wear>({ id: `${f.id}:${clothId}`, clothId, at: f.at, fitId: f.id }, f.at) })));
  return { items, wears, fits };
};

const dayOf = (iso?: string): Day | null => (iso ? iso.slice(0, 10) : null);
const msOf = (iso?: string): Ms => Date.parse(iso ?? '') || 0;
const asCat = (c: string): ClothCat => ((CATS as readonly string[]).includes(c) ? (c as ClothCat) : 'Other');
const asSeason = (s: string): Season => ((SEASONS as readonly string[]).includes(s) ? (s as Season) : 'All year');
const asRating = (r: string): Rating | null => ((RATINGS as readonly string[]).includes(r) ? (r as Rating) : null);

/** Version 2 kept counts on each piece and uri strings for photos. Version 3 derives counts from wears and keeps photos as media refs. */
export function migrateV3(old: Record<string, unknown>): Record<string, unknown> {
  const oldItems = ((old.items as LegacyCloth[] | undefined) ?? []).filter((i) => i && typeof i.id === 'string');
  const oldFits = ((old.fits as LegacyFit[] | undefined) ?? []).filter((f) => f && typeof f.id === 'string');
  const items: Cloth[] = oldItems.map((i) => {
    const at = msOf(i.addedAt);
    return {
      id: i.id, createdAt: at, updatedAt: at, deletedAt: null, name: i.name, cat: asCat(i.cat), color: i.color, size: i.size ?? '', count: Math.max(1, i.count || 1),
      season: asSeason(i.season), brand: i.brand ?? '', photos: [], washUntil: dayOf(i.washUntil), washDays: null, boughtOn: null, note: '',
    };
  });
  const fits: Fit[] = oldFits.map((f) => {
    const at = msOf(f.date);
    return { id: f.id, createdAt: at, updatedAt: at, deletedAt: null, at, occasion: f.place, clothIds: f.items, photo: null, rating: asRating(f.rating), sentToWash: false, eventId: null };
  });
  const wears: Wear[] = fits.flatMap((f) => f.clothIds.map((clothId) => ({ id: `${f.id}:${clothId}`, clothId, at: f.at, fitId: f.id, createdAt: f.at, updatedAt: f.at, deletedAt: null })));
  // The old counts stay on the piece. No wear record is made up for them.
  for (const c of items) {
    const i = oldItems.find((x) => x.id === c.id)!;
    const logged = fits.filter((f) => f.clothIds.includes(c.id)).length;
    const before: ClothBefore = { wears: Math.max(0, (i.wears || 0) - logged), lastWorn: i.lastWorn ? msOf(i.lastWorn) || null : null, fitChecks: Math.max(0, (i.fitChecks || 0) - logged) };
    if (before.wears || before.lastWorn || before.fitChecks) c.before = before;
  }
  return { items, wears, fits };
}

export const useWardrobe = persisted('wardrobe', {
  version: 3,
  empty,
  seed,
  media: (d): MediaRef[] => [...d.items.flatMap((i) => i.photos), ...d.fits.flatMap((f) => (f.photo ? [f.photo] : []))],
  migrations: {
    2: dropSeedStep(legacySeed as never, (() => ({ items: [], fits: [], draft: [] })) as never, ['date', 'washUntil']),
    3: (old) => migrateV3(old),
  },
  actions: (set, get): WardrobeActions => ({
    add: (c) => {
      const rec = create<Cloth>({ washUntil: null, washDays: null, boughtOn: null, note: '', ...c });
      set((s) => ({ items: [rec, ...s.items] }));
      return rec.id;
    },
    update: (id, p) => set((s) => ({ items: s.items.map((i) => (i.id === id ? touch(i, p) : i)) })),
    remove: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? tombstone(i) : i)) })),
    restore: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? unremove(i) : i)) })),
    setWash: (id, until) => set((s) => ({ items: s.items.map((i) => (i.id === id ? touch(i, { washUntil: until }) : i)) })),
    wore: (id, at = now()) => set((s) => ({ wears: [...s.wears, create<Wear>({ clothId: id, at, fitId: null })] })),
    logFit: (f) => {
      const stamp = now();
      const fit = create<Fit>({ at: f.at, occasion: f.occasion, clothIds: f.clothIds, photo: f.photo, rating: f.rating, sentToWash: f.washIds.length > 0, eventId: f.eventId ?? null }, stamp);
      const day = dayKey(f.at);
      set((s) => ({
        fits: [fit, ...s.fits],
        wears: [...s.wears, ...wearsFor(fit.id, f.at, f.clothIds, stamp)],
        items: s.items.map((i) => (f.washIds.includes(i.id) ? touch(i, { washUntil: addDays(day, i.washDays ?? WASH_DAYS) }, stamp) : i)),
      }));
      return fit.id;
    },
    editFit: (id, f) => {
      const stamp = now();
      const day = dayKey(f.at);
      set((s) => ({
        fits: s.fits.map((x) => (x.id === id ? touch(x, { at: f.at, occasion: f.occasion, clothIds: f.clothIds, photo: f.photo, rating: f.rating, sentToWash: f.washIds.length > 0 }, stamp) : x)),
        wears: [...s.wears.filter((w) => w.fitId !== id), ...wearsFor(id, f.at, f.clothIds, stamp)],
        items: s.items.map((i) => (f.washIds.includes(i.id) ? touch(i, { washUntil: addDays(day, i.washDays ?? WASH_DAYS) }, stamp) : i)),
      }));
    },
    removeFit: (id) => {
      const stamp = now();
      set((s) => ({ fits: s.fits.map((f) => (f.id === id ? tombstone(f, stamp) : f)), wears: s.wears.map((w) => (w.fitId === id && w.deletedAt === null ? tombstone(w, stamp) : w)) }));
    },
    restoreFit: (id) => {
      const fit = get().fits.find((f) => f.id === id);
      const stamp = now();
      set((s) => ({ fits: s.fits.map((f) => (f.id === id ? unremove(f, stamp) : f)), wears: s.wears.map((w) => (w.fitId === id && fit && w.deletedAt === fit.deletedAt ? unremove(w, stamp) : w)) }));
    },
    purge: (at) => {
      const s = get();
      const kept = purgeTombstones(s.items, at);
      const gone = s.items.filter((i) => !kept.includes(i)).flatMap((i) => i.photos);
      set({ items: kept, wears: purgeTombstones(s.wears, at), fits: purgeTombstones(s.fits, at) });
      return gone;
    },
  }),
});

/* ---------- derived values ---------- */

export const liveItems = (items: readonly Cloth[]): Cloth[] => live(items);

/** True while the piece is in the wash. The back day itself still counts. */
export const inWash = (c: Pick<Cloth, 'washUntil'>, today: Day = dayKey()): boolean => c.washUntil !== null && c.washUntil >= today;

/** Total pieces: the sum of each piece's count. */
export const pieces = (items: readonly Cloth[]): number => live(items).reduce((n, i) => n + i.count, 0);

export const colorName = (hex: string): string => [...COLORS, ...MORE_COLORS].find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? '';

export type ClothStats = { wears: number; lastWorn: Ms | null; fitChecks: number };

/** Wears, last worn and fit checks for one piece: the logs plus any counts an older build kept on it. */
export function clothStats(piece: string | Pick<Cloth, 'id' | 'before'>, wears: readonly Wear[], fits: readonly Fit[]): ClothStats {
  const id = typeof piece === 'string' ? piece : piece.id;
  const before = typeof piece === 'string' ? undefined : piece.before;
  const mine = live(wears).filter((w) => w.clothId === id);
  const times = [...mine.map((w) => w.at), ...(before?.lastWorn ? [before.lastWorn] : [])];
  return {
    wears: mine.length + (before?.wears ?? 0),
    lastWorn: times.length ? Math.max(...times) : null,
    fitChecks: live(fits).filter((f) => f.clothIds.includes(id)).length + (before?.fitChecks ?? 0),
  };
}

const setKey = (ids: readonly string[]): string => [...ids].sort().join('|');

/** How many logged fits used exactly this set of pieces. */
export function timesWorn(fit: Pick<Fit, 'clothIds'>, fits: readonly Fit[]): number {
  const key = setKey(fit.clothIds);
  return live(fits).filter((f) => setKey(f.clothIds) === key).length;
}

export const sortedFits = (fits: readonly Fit[]): Fit[] => [...live(fits)].sort((a, b) => b.at - a.at);

export { purgeTombstones, newId };
