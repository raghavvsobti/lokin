import { addDays, clock, dayKey } from '@/features/glow/dates';
import { dropSeedStep, persisted, uid } from '@/lib/store';
import { TINT } from '@/theme';

/* ---------- caffeine (SCOPE: Logic to test first) ---------- */

export const DRINKS = ['Espresso', 'Americano', 'Latte', 'Flat white', 'Cappuccino', 'Cold brew', 'Filter kaapi', 'Masala chai', 'Ginger chai', 'Green tea', 'Black tea', 'Matcha'] as const;
export type Drink = (typeof DRINKS)[number];

/** mg at medium size. */
export const MG: Record<Drink, number> = { Espresso: 65, Americano: 130, Latte: 130, 'Flat white': 130, Cappuccino: 130, 'Cold brew': 200, 'Filter kaapi': 95, 'Masala chai': 50, 'Ginger chai': 50, 'Green tea': 30, 'Black tea': 45, Matcha: 70 };

export const SIZES = ['Small', 'Medium', 'Large'] as const;
export type Size = (typeof SIZES)[number];
export const SIZE_X: Record<Size, number> = { Small: 0.7, Medium: 1, Large: 1.4 };

export const MILKS = ['None', 'Dairy', 'Oat', 'Almond'] as const;
export const SUGARS = ['None', '1 spoon', '2 spoons', 'Honey'] as const;
export const WHERES = ['Home', 'Cafe', 'Office'] as const;
export type Milk = (typeof MILKS)[number];
export type Sugar = (typeof SUGARS)[number];
export type Where = (typeof WHERES)[number];

export const caffeine = (d: Drink, s: Size) => Math.round(MG[d] * SIZE_X[s]);

/** Bar color: orange above 75% of the limit (300 of 400), red above the limit. */
export function level(mg: number, limit: number): 'ok' | 'high' | 'over' {
  if (mg > limit) return 'over';
  if (mg > limit * 0.75) return 'high';
  return 'ok';
}

/* ---------- art ---------- */

const MUG = (fill: string) => `<path d="M28 44h56v26a28 28 0 01-56 0z" fill="#ffffff" stroke="#1d1d1f" stroke-width="4"/><path d="M33 50h46v18a23 23 0 01-46 0z" fill="${fill}"/><path d="M84 52h6a10 10 0 010 20h-7" fill="none" stroke="#1d1d1f" stroke-width="4"/><path d="M44 14c-4 6 4 10 0 18M58 14c-4 6 4 10 0 18M72 14c-4 6 4 10 0 18" fill="none" stroke="#1d1d1f" stroke-width="3" stroke-linecap="round" opacity=".45"/><path d="M20 102h72" stroke="#1d1d1f" stroke-width="4" stroke-linecap="round"/>`;
const GLASS = '<path d="M38 30h44l-6 76H44z" fill="#ffffff" stroke="#1d1d1f" stroke-width="4" stroke-linejoin="round"/><path d="M41 48h38l-4 54H45z" fill="#3b2416"/><rect x="50" y="58" width="12" height="12" rx="3" fill="#ffffff" opacity=".6"/><path d="M66 30l8-20" stroke="#1d1d1f" stroke-width="5" stroke-linecap="round"/>';

type Family = 'coffee' | 'milky' | 'chai' | 'tea' | 'cold';
const family = (d: Drink): Family =>
  d === 'Cold brew' ? 'cold' : d.includes('chai') ? 'chai' : d === 'Green tea' || d === 'Matcha' ? 'tea' : d === 'Black tea' ? 'chai' : ['Latte', 'Flat white', 'Cappuccino'].includes(d) ? 'milky' : 'coffee';

/** Cup drawing per drink (from the Sips artboard). */
export const cupArt = (d: Drink) => ({ coffee: MUG('#6b4226'), milky: MUG('#6b4226'), chai: MUG('#c98a4b'), tea: MUG('#9cc45a'), cold: GLASS })[family(d)];
/** Soft tile behind a cup. */
export const cupTint = (d: Drink) => ({ coffee: TINT[3], milky: TINT[5], chai: TINT[5], tea: TINT[2], cold: TINT[4] })[family(d)];

/* ---------- store ---------- */

export type Cup = { id: string; name: string; drink: Drink; size: Size; milk: Milk; sugar: Sugar; where: Where; place: string; price: number | null; at: number; mg: number };
export type Usual = Omit<Cup, 'id' | 'at' | 'mg'> & { id: string; note: string };

type SipsData = {
  cups: Cup[];
  usuals: Usual[];
  limit: number;
  lastCup: string;
};
type SipsActions = {
  add: (c: Omit<Cup, 'id' | 'mg'>) => void;
  addUsual: (u: Omit<Usual, 'id'>) => void;
  setLimit: (mg: number) => void;
  setLastCup: (t: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    sips: SipsData;
  }
}

/** 'Flat white, oat' */
export const cupName = (d: Drink, milk: Milk) => (milk === 'Oat' || milk === 'Almond' ? `${d}, ${milk.toLowerCase()}` : d);
/** 'Blue Tokai, HSR Layout' -> 'Blue Tokai'; empty place -> where. */
export const placeShort = (c: Pick<Cup, 'place' | 'where'>) => (c.place.split(',')[0].trim() || c.where);

const at = (daysAgo: number, h: number, m: number) => { const d = addDays(new Date(), -daysAgo); d.setHours(h, m, 0, 0); return d.getTime(); };
const mk = (name: string, drink: Drink, t: number, extra: Partial<Cup> = {}): Cup => ({
  id: uid(), name, drink, size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null, at: t, mg: caffeine(drink, extra.size ?? 'Medium'), ...extra,
});

const filter = (d: number) => mk('Filter coffee', 'Filter kaapi', at(d, 7, 40));
const chai = (d: number, h: number) => mk('Masala chai', 'Masala chai', at(d, h, 0), { milk: 'Dairy', sugar: '1 spoon' });
const flat = (d: number) => mk('Flat white, oat', 'Flat white', at(d, 11, 15), { milk: 'Oat', where: 'Cafe', place: 'Blue Tokai, HSR Layout', price: 290 });

/** A fresh install: no cups, the 400 mg limit, last cup at 3 pm. */
export const empty = (): SipsData => ({ cups: [], usuals: [], limit: 400, lastCup: '3:00 pm' });

/** Last 6 days: 3, 4, 2, 5, 3, 1 cups. Today: filter coffee and a flat white. Plus three usual drinks. */
export const seed = (): SipsData => ({
  cups: [
    filter(6), chai(6, 11), chai(6, 17),
    filter(5), chai(5, 11), chai(5, 17), mk('Green tea', 'Green tea', at(5, 15, 0)),
    filter(4), chai(4, 17),
    filter(3), flat(3), chai(3, 13), chai(3, 17), mk('Cold brew', 'Cold brew', at(3, 15, 30), { where: 'Cafe', place: 'Third Wave', price: 260 }),
    filter(2), chai(2, 11), chai(2, 17),
    filter(1),
    filter(0), flat(0),
  ],
  usuals: [
    { id: 'u1', name: 'Flat white, oat', drink: 'Flat white', size: 'Medium', milk: 'Oat', sugar: 'None', where: 'Cafe', place: 'Blue Tokai, HSR Layout', price: 290, note: 'Blue Tokai. Usually ₹290' },
    { id: 'u2', name: 'Masala chai, less sugar', drink: 'Masala chai', size: 'Medium', milk: 'Dairy', sugar: '1 spoon', where: 'Home', place: '', price: null, note: 'Home. 2 a day' },
    { id: 'u3', name: 'Cold brew', drink: 'Cold brew', size: 'Medium', milk: 'None', sugar: 'None', where: 'Cafe', place: 'Third Wave', price: 260, note: 'Third Wave. Usually ₹260' },
  ],
  limit: 400,
  lastCup: '3:00 pm',
});

export const useSips = persisted('sips', {
  version: 2,
  empty,
  seed,
  // The v1 seed made up cup ids and used times relative to install day.
  migrations: { 2: dropSeedStep(seed, empty, ['id', 'at']) },
  actions: (set): SipsActions => ({
    add: (c) => set((s) => ({ cups: [...s.cups.filter((x) => x.at > Date.now() - 60 * 86400000), { ...c, id: uid(), mg: caffeine(c.drink, c.size) }] })),
    addUsual: (u) => set((s) => (s.usuals.some((x) => x.name === u.name && x.place === u.place) ? {} : { usuals: [...s.usuals, { ...u, id: uid() }] })),
    setLimit: (limit) => set({ limit }),
    setLastCup: (lastCup) => set({ lastCup }),
  }),
});

export const cupsOn = (cups: Cup[], d: Date) => cups.filter((c) => dayKey(new Date(c.at)) === dayKey(d));

/** 'Home. 7:40 am' or 'Home. Just now' */
export const cupSub = (c: Cup) => `${placeShort(c)}. ${Date.now() - c.at < 90000 ? 'Just now' : clock(new Date(c.at))}`;
