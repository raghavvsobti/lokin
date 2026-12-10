import { dropSeedStep, persisted, uid } from '@/lib/store';
import { addDays, dayMonShort, nextWeekday } from '@/features/stash/dates';

export const CATS = ['Jacket', 'Shirt', 'Jeans', 'Shoes', 'Other'] as const;
export type ClothCat = (typeof CATS)[number];

/** Plural names used on the Wardrobe tiles and the ClothItem sub line. */
export const CAT_PLURAL: Record<ClothCat, string> = { Jacket: 'Jackets', Shirt: 'Shirts', Jeans: 'Jeans', Shoes: 'Shoes', Other: 'Other' };
/** Tile order on the Wardrobe grid. */
export const TILE_ORDER: ClothCat[] = ['Jacket', 'Shoes', 'Jeans', 'Shirt', 'Other'];

export const COLORS = [
  { hex: '#34435a', name: 'navy' },
  { hex: '#1d1d1f', name: 'black' },
  { hex: '#f4efe6', name: 'cream' },
  { hex: '#51688a', name: 'denim' },
  { hex: '#b9773f', name: 'brown' },
  { hex: '#8a8a90', name: 'grey' },
  { hex: '#c8371e', name: 'red' },
] as const;

export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export const SHOE_SIZES = ['6', '7', '8', '9', '10', '11'] as const;
export const SEASONS = ['Winter', 'Summer', 'Monsoon', 'All year'] as const;
export const OCCASIONS = ['Office', 'Going out', 'Home', 'Event'] as const;
export const RATINGS = ['Fire', 'Solid', 'Mid'] as const;

export type Cloth = {
  id: string;
  name: string;
  cat: ClothCat;
  color: string;
  size: string;
  count: number;
  season: string;
  brand: string;
  photos: string[];
  /** In the wash until this date. */
  washUntil?: string;
  wears: number;
  lastWorn?: string;
  fitChecks: number;
  addedAt: string;
};

export type Fit = {
  id: string;
  date: string;
  place: string;
  items: string[];
  photo?: string;
  rating: string;
  /** How many times this exact set of pieces has been logged. */
  times: number;
  /** Fixed label for the history row. Without it the label is built from the pieces. */
  label?: string;
};

/** A photo picked on ClothPhotos: a real uri, or one of the sample drawings. */
export type DraftPhoto = { uri?: string; sample?: { cat: ClothCat; tint: string } };

type WardrobeData = {
  items: Cloth[];
  fits: Fit[];
  /** Photos carried from ClothPhotos (step 1) to ClothAdd (step 2). */
  draft: DraftPhoto[];
};
type WardrobeActions = {
  setDraft: (d: DraftPhoto[]) => void;
  add: (c: Omit<Cloth, 'id' | 'wears' | 'fitChecks' | 'addedAt'>) => string;
  update: (id: string, p: Partial<Cloth>) => void;
  remove: (id: string) => void;
  setWash: (id: string, on: boolean) => void;
  logFit: (f: { place: string; items: string[]; photo?: string; rating: string; wash: boolean }) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    wardrobe: WardrobeData;
  }
}

export const WASH_DAYS = 3;

const piece = (id: string, name: string, cat: ClothCat, color: string, size: string, count: number, extra: Partial<Cloth> = {}): Cloth => ({
  id, name, cat, color, size, count, season: 'All year', brand: '', photos: [], wears: 0, fitChecks: 0, addedAt: '2026-10-01T10:00:00.000Z', ...extra,
});

const seedItems = (): Cloth[] => {
  const back = nextWeekday(4);
  return [
    piece('bomber', 'Navy bomber', 'Jacket', '#34435a', 'M', 1, { season: 'Winter', wears: 7, lastWorn: '2026-11-28T19:00:00.000Z', fitChecks: 3, addedAt: '2026-12-07T10:00:00.000Z' }),
    piece('leather', 'Black leather jacket', 'Jacket', '#1d1d1f', 'M', 1, { season: 'Winter', wears: 4 }),
    piece('denimjk', 'Denim jacket', 'Jacket', '#51688a', 'M', 1, { wears: 9 }),
    piece('hoodie', 'Grey hoodie', 'Jacket', '#8a8a90', 'L', 1, { season: 'Winter', wears: 12 }),
    piece('sneakers', 'White sneakers', 'Shoes', '#fafafa', '9', 1, { wears: 30, fitChecks: 3 }),
    piece('loafers', 'Brown loafers', 'Shoes', '#b9773f', '9', 1, { wears: 6 }),
    piece('runners', 'Running shoes', 'Shoes', '#8a8a90', '9', 1, { wears: 20 }),
    piece('boots', 'Black boots', 'Shoes', '#1d1d1f', '9', 1, { season: 'Winter', wears: 3 }),
    piece('sandals', 'Sandals', 'Shoes', '#b9773f', '9', 1, { season: 'Summer', wears: 15 }),
    piece('formal', 'Formal shoes', 'Shoes', '#1d1d1f', '9', 1, { wears: 2 }),
    piece('greyshirt', 'Grey shirt', 'Shirt', '#8a8a90', 'M', 2, { wears: 10, washUntil: back }),
    piece('jeans', 'Jeans', 'Jeans', '#51688a', '32', 2, { wears: 25, fitChecks: 4, lastWorn: '2026-11-28T19:00:00.000Z' }),
    piece('blackjeans', 'Black jeans', 'Jeans', '#1d1d1f', '32', 2, { wears: 14, washUntil: back }),
    piece('lightjeans', 'Light jeans', 'Jeans', '#8fa6c4', '32', 1, { season: 'Summer', wears: 5 }),
    piece('whiteshirt', 'White shirt', 'Shirt', '#f4efe6', 'M', 3, { wears: 22, fitChecks: 4, lastWorn: '2026-11-28T19:00:00.000Z' }),
    piece('linen', 'Linen shirt', 'Shirt', '#e9dcc3', 'M', 2, { season: 'Summer', wears: 6 }),
    piece('check', 'Check shirt', 'Shirt', '#c8371e', 'M', 2, { wears: 8 }),
    piece('tee', 'Black tee', 'Shirt', '#1d1d1f', 'M', 2, { wears: 18 }),
  ];
};

const seedFits = (): Fit[] => [
  { id: 'f3', date: new Date().toISOString(), place: 'Office', items: ['whiteshirt', 'jeans', 'sneakers'], rating: 'Fire', times: 3 },
  { id: 'f2', date: '2026-11-28T19:00:00.000Z', place: 'Asha’s dinner', items: ['bomber', 'whiteshirt', 'jeans'], rating: 'Fire', times: 1, label: 'Navy jacket' },
  { id: 'f1', date: '2026-11-26T09:00:00.000Z', place: 'Office', items: ['whiteshirt', 'jeans'], rating: 'Solid', times: 2, label: 'White shirt, jeans' },
];

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** A fresh install: an empty wardrobe. */
export const empty = (): WardrobeData => ({ items: [], fits: [], draft: [] });

/** Sample pieces and logged fits from the Wardrobe artboards. */
export const seed = (): WardrobeData => ({ items: seedItems(), fits: seedFits(), draft: [] });

export const useWardrobe = persisted('wardrobe', {
  version: 2,
  empty,
  seed,
  // The v1 seed dated the newest fit and the wash from install day.
  migrations: { 2: dropSeedStep(seed, empty, ['date', 'washUntil']) },
  actions: (set): WardrobeActions => ({
    setDraft: (draft) => set({ draft }),
    add: (c) => {
      const id = uid();
      set((s) => ({ items: [{ ...c, id, wears: 0, fitChecks: 0, addedAt: new Date().toISOString() }, ...s.items] }));
      return id;
    },
    update: (id, p) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...p } : i)) })),
    remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id), fits: s.fits.map((f) => ({ ...f, items: f.items.filter((x) => x !== id) })).filter((f) => f.items.length) })),
    setWash: (id, on) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, washUntil: on ? addDays(new Date(), WASH_DAYS) : undefined } : i)) })),
    logFit: ({ place, items, photo, rating, wash }) =>
      set((s) => {
        const now = new Date().toISOString();
        const before = s.fits.filter((f) => sameSet(f.items, items)).length;
        const fit: Fit = { id: uid(), date: now, place, items, photo, rating, times: before + 1 };
        return {
          fits: [fit, ...s.fits],
          items: s.items.map((i) =>
            items.includes(i.id) ? { ...i, wears: i.wears + 1, fitChecks: i.fitChecks + 1, lastWorn: now, washUntil: wash && i.cat !== 'Shoes' ? addDays(now, WASH_DAYS) : i.washUntil } : i,
          ),
        };
      }),
  }),
});

/* ---------- selectors ---------- */

export const inWash = (c: Cloth, now = new Date()) => !!c.washUntil && new Date(c.washUntil) > now;

export const pieces = (items: Cloth[]) => items.reduce((n, i) => n + i.count, 0);

export const colorName = (hex: string) => COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase())?.name ?? '';

/** 'White shirt, jeans': first name as is, the rest lower case. Shoes left out unless that is all there is. */
export function joinNames(names: string[]) {
  return names.map((n, i) => (i ? n.charAt(0).toLowerCase() + n.slice(1) : n)).join(', ');
}

export function fitLabel(f: Fit, items: Cloth[]) {
  if (f.label) return f.label;
  const ps = f.items.map((id) => items.find((i) => i.id === id)).filter((x): x is Cloth => !!x);
  const main = ps.filter((p) => p.cat !== 'Shoes');
  return joinNames((main.length ? main : ps).map((p) => p.name));
}

/** Pieces worn together with this one in logged fits, most recent first. */
export function wornWith(id: string, fits: Fit[], items: Cloth[]) {
  const ids: string[] = [];
  fits.filter((f) => f.items.includes(id)).forEach((f) => f.items.forEach((x) => { if (x !== id && !ids.includes(x)) ids.push(x); }));
  const ps = ids.map((x) => items.find((i) => i.id === x)).filter((x): x is Cloth => !!x && x.cat !== 'Shoes');
  return joinNames(ps.map((p) => p.name));
}

/** Text export used by Copy for AI and Export. */
export function wardrobeText(items: Cloth[], fits: Fit[]) {
  const lines: string[] = [];
  lines.push(`My wardrobe (${pieces(items)} pieces). Help me plan outfits from what I own.`);
  for (const cat of TILE_ORDER) {
    const list = items.filter((i) => i.cat === cat);
    if (!list.length) continue;
    lines.push('', `${CAT_PLURAL[cat]}:`);
    for (const i of list) {
      const bits = [colorName(i.color), i.size && `size ${i.size}`, i.count > 1 && `x${i.count}`, i.season !== 'All year' && i.season.toLowerCase(), i.brand, inWash(i) && 'in the wash', i.lastWorn && `last worn ${dayMonShort(i.lastWorn)}`].filter(Boolean);
      lines.push(`- ${i.name}${bits.length ? ` (${bits.join(', ')})` : ''}`);
    }
  }
  const recent = fits.slice(0, 5);
  if (recent.length) {
    lines.push('', 'Recent fits:');
    recent.forEach((f) => lines.push(`- ${dayMonShort(f.date)}, ${f.place}: ${fitLabel({ ...f, label: undefined }, items)} (${f.rating.toLowerCase()})`));
  }
  return lines.join('\n');
}
