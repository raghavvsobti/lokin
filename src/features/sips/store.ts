import { newId } from '@/lib/id';
import type { Raw } from '@/lib/deep';
import type { Money } from '@/lib/format';
import { create, touch, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { TINT } from '@/theme';
import { addDays, atMin, dayKey, now, parseClock, type Min, type Ms } from '@/lib/time';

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

export const caffeine = (d: Drink, s: Size): number => Math.round(MG[d] * SIZE_X[s]);

/* ---------- art ---------- */

const MUG = (fill: string) => `<path d="M28 44h56v26a28 28 0 01-56 0z" fill="#ffffff" stroke="#1d1d1f" stroke-width="4"/><path d="M33 50h46v18a23 23 0 01-46 0z" fill="${fill}"/><path d="M84 52h6a10 10 0 010 20h-7" fill="none" stroke="#1d1d1f" stroke-width="4"/><path d="M44 14c-4 6 4 10 0 18M58 14c-4 6 4 10 0 18M72 14c-4 6 4 10 0 18" fill="none" stroke="#1d1d1f" stroke-width="3" stroke-linecap="round" opacity=".45"/><path d="M20 102h72" stroke="#1d1d1f" stroke-width="4" stroke-linecap="round"/>`;
const GLASS = '<path d="M38 30h44l-6 76H44z" fill="#ffffff" stroke="#1d1d1f" stroke-width="4" stroke-linejoin="round"/><path d="M41 48h38l-4 54H45z" fill="#3b2416"/><rect x="50" y="58" width="12" height="12" rx="3" fill="#ffffff" opacity=".6"/><path d="M66 30l8-20" stroke="#1d1d1f" stroke-width="5" stroke-linecap="round"/>';

type Family = 'coffee' | 'milky' | 'chai' | 'tea' | 'cold';
const family = (d: Drink): Family =>
  d === 'Cold brew' ? 'cold' : d.includes('chai') ? 'chai' : d === 'Green tea' || d === 'Matcha' ? 'tea' : d === 'Black tea' ? 'chai' : ['Latte', 'Flat white', 'Cappuccino'].includes(d) ? 'milky' : 'coffee';

/** Cup drawing per drink (from the Sips artboard). */
export const cupArt = (d: Drink): string => ({ coffee: MUG('#6b4226'), milky: MUG('#6b4226'), chai: MUG('#c98a4b'), tea: MUG('#9cc45a'), cold: GLASS })[family(d)];
/** Soft tile behind a cup. */
export const cupTint = (d: Drink): string => ({ coffee: TINT[3], milky: TINT[5], chai: TINT[5], tea: TINT[2], cold: TINT[4] })[family(d)];

/* ---------- records ---------- */

/** What makes a cup, minus when and how much caffeine. */
export type CupSpec = { drink: Drink; size: Size; milk: Milk; sugar: Sugar; where: Where; place: string; price: Money | null };
export type Cup = BaseRecord & CupSpec & { at: Ms; mg: number };
export type Usual = BaseRecord & { cup: CupSpec; label: string };

export type SipsData = { cups: Cup[]; usuals: Usual[]; limitMg: number; lastCup: Min };

export type SipsActions = {
  /** Log one cup. Returns it so the caller can offer Undo. */
  add: (c: CupSpec, at?: Ms) => Cup;
  update: (id: string, c: CupSpec, at: Ms) => void;
  remove: (id: string) => void;
  restore: (id: string) => void;
  /** Saves a usual, or updates the one with the same drink, size, milk and place. */
  saveUsual: (spec: CupSpec) => Usual;
  removeUsual: (id: string) => void;
  restoreUsual: (id: string) => void;
  setLimit: (mg: number) => void;
  setLastCup: (m: Min) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    sips: SipsData;
  }
}

/** 'Flat white, oat' */
export const cupName = (d: Drink, milk: Milk): string => (milk === 'Oat' || milk === 'Almond' ? `${d}, ${milk.toLowerCase()}` : d);
/** 'Blue Tokai, HSR Layout' -> 'Blue Tokai'; empty place -> where. */
export const placeShort = (c: Pick<CupSpec, 'place' | 'where'>): string => (c.place.split(',')[0].trim() || c.where);
/** Key of a combination: drink, size, milk and place. */
export const comboKey = (c: Pick<CupSpec, 'drink' | 'size' | 'milk' | 'place'>): string => [c.drink, c.size, c.milk, c.place.trim().toLowerCase()].join('|');

/** A fresh install: no cups, the 400 mg limit, last cup at 3 pm. */
export const empty = (): SipsData => ({ cups: [], usuals: [], limitMg: 400, lastCup: 900 });

/** Last 6 days: 3, 4, 2, 5, 3, 1 cups. Today: filter coffee and a flat white. Plus three usual drinks. */
export const seed = (at: Ms): SipsData => {
  const today = dayKey(at);
  const cupAt = (ago: number, h: number, m: number) => Math.min(atMin(addDays(today, -ago), h * 60 + m), at - 5 * 60_000);
  const inr = (n: number): Money => ({ minor: n * 100, currency: 'INR' });
  let n = 0;
  const mk = (drink: Drink, t: number, o: Partial<CupSpec> = {}): Cup => {
    const spec: CupSpec = { drink, size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null, ...o };
    return { id: `seed:sips:c${++n}`, createdAt: at, updatedAt: at, deletedAt: null, ...spec, at: t, mg: caffeine(drink, spec.size) };
  };
  const filter = (d: number) => mk('Filter kaapi', cupAt(d, 7, 40));
  const chai = (d: number, h: number) => mk('Masala chai', cupAt(d, h, 0), { milk: 'Dairy', sugar: '1 spoon' });
  const flat = (d: number, h = 11) => mk('Flat white', cupAt(d, h, 15), { milk: 'Oat', where: 'Cafe', place: 'Blue Tokai, HSR Layout', price: inr(290) });
  const usual = (slug: string, label: string, cup: CupSpec): Usual => ({ id: `seed:sips:${slug}`, createdAt: at, updatedAt: at, deletedAt: null, label, cup });
  return {
    cups: [
      filter(6), chai(6, 11), chai(6, 17),
      filter(5), chai(5, 11), chai(5, 17), mk('Green tea', cupAt(5, 15, 0)),
      filter(4), chai(4, 17),
      filter(3), flat(3), chai(3, 13), chai(3, 17), mk('Cold brew', cupAt(3, 15, 30), { where: 'Cafe', place: 'Third Wave', price: inr(260) }),
      filter(2), chai(2, 11), chai(2, 17),
      filter(1),
      filter(0), flat(0),
    ],
    usuals: [
      usual('flat', 'Flat white, oat', { drink: 'Flat white', size: 'Medium', milk: 'Oat', sugar: 'None', where: 'Cafe', place: 'Blue Tokai, HSR Layout', price: inr(290) }),
      usual('chai', 'Masala chai, less sugar', { drink: 'Masala chai', size: 'Medium', milk: 'Dairy', sugar: '1 spoon', where: 'Home', place: '', price: null }),
      usual('cold', 'Cold brew', { drink: 'Cold brew', size: 'Medium', milk: 'None', sugar: 'None', where: 'Cafe', place: 'Third Wave', price: inr(260) }),
    ],
    limitMg: 400,
    lastCup: 900,
  };
};

/* ---------- v1 -> v2 ---------- */

type V1Cup = { id: string; drink: Drink; size: Size; milk: Milk; sugar: Sugar; where: Where; place: string; price: number | null; at: number; mg: number };
const isRow = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * v1 cups carried a price in whole rupees and the old seed made up ids and times, so the sample is
 * recognised by its shape (the Blue Tokai flat white at 290, the three usuals), not by its ids.
 */
export const migrate2 = (old: Raw, ctx: { now: Ms }): Raw => {
  const at = ctx.now;
  const cups = (Array.isArray(old.cups) ? old.cups.filter(isRow) : []) as unknown as V1Cup[];
  const looksSeed = cups.length === 21 && cups.some((c) => c.place === 'Blue Tokai, HSR Layout' && c.price === 290) && cups.every((c) => !c.place || ['Blue Tokai, HSR Layout', 'Third Wave'].includes(c.place));
  const keep = looksSeed ? [] : cups;
  const usualsOld = (Array.isArray(old.usuals) ? old.usuals.filter(isRow) : []) as unknown as (V1Cup & { name: string })[];
  const usualSeed = usualsOld.length === 3 && usualsOld.map((u) => u.id).join() === 'u1,u2,u3';
  const price = (n: number | null): Money | null => (n === null ? null : { minor: Math.round(n * 100), currency: 'INR' });
  const spec = (c: V1Cup): CupSpec => ({ drink: c.drink, size: c.size, milk: c.milk, sugar: c.sugar, where: c.where, place: c.place, price: price(c.price) });
  const lastCup = typeof old.lastCup === 'string' ? parseClock(old.lastCup) : null;
  return {
    cups: keep.map((c): Cup => ({ id: newId(), createdAt: at, updatedAt: at, deletedAt: null, ...spec(c), at: c.at, mg: c.mg })),
    usuals: usualSeed ? [] : usualsOld.map((u): Usual => ({ id: newId(), createdAt: at, updatedAt: at, deletedAt: null, label: u.name, cup: spec(u) })),
    limitMg: typeof old.limit === 'number' ? old.limit : 400,
    lastCup: lastCup ?? 900,
  } as unknown as Raw;
};

export const useSips = persisted('sips', {
  version: 2,
  empty,
  seed,
  migrations: { 2: (old, ctx) => migrate2(old, ctx) },
  actions: (set, get): SipsActions => ({
    add: (c, at = now()) => {
      const rec = create<Cup>({ ...c, at, mg: caffeine(c.drink, c.size) }, now());
      set((s) => ({ cups: [...s.cups, rec] }));
      return rec;
    },
    update: (id, c, at) => set((s) => ({ cups: s.cups.map((x) => (x.id === id ? touch(x, { ...c, at, mg: caffeine(c.drink, c.size) }) : x)) })),
    remove: (id) => set((s) => ({ cups: s.cups.map((x) => (x.id === id ? { ...x, deletedAt: now(), updatedAt: now() } : x)) })),
    restore: (id) => set((s) => ({ cups: s.cups.map((x) => (x.id === id ? { ...x, deletedAt: null, updatedAt: now() } : x)) })),
    saveUsual: (spec) => {
      const found = get().usuals.find((u) => u.deletedAt === null && comboKey(u.cup) === comboKey(spec));
      if (found) {
        const rec = touch(found, { cup: spec });
        set((s) => ({ usuals: s.usuals.map((u) => (u.id === found.id ? rec : u)) }));
        return rec;
      }
      const rec = create<Usual>({ cup: spec, label: cupName(spec.drink, spec.milk) });
      set((s) => ({ usuals: [...s.usuals, rec] }));
      return rec;
    },
    removeUsual: (id) => set((s) => ({ usuals: s.usuals.map((u) => (u.id === id ? { ...u, deletedAt: now(), updatedAt: now() } : u)) })),
    restoreUsual: (id) => set((s) => ({ usuals: s.usuals.map((u) => (u.id === id ? { ...u, deletedAt: null, updatedAt: now() } : u)) })),
    setLimit: (mg) => set({ limitMg: Math.max(50, Math.min(600, Math.round(mg))) }),
    setLastCup: (lastCup) => set({ lastCup }),
  }),
});
