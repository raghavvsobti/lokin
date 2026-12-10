import type { Money } from '@/lib/format';
import type { Id } from '@/lib/id';
import { create, remove, touch, unremove, type BaseRecord, type New } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Ms } from '@/lib/time';
import { dropV1Seed, migrateV3 } from './legacy';
import { DEFAULT_LASTS, learnedPace, newestFirst } from './logic';

export const SEGS = ['Groceries', 'Smell good', 'Pooja kit'] as const;
export type Seg = (typeof SEGS)[number];
export const KINDS = ['Groceries', 'Perfume', 'Deo', 'Pooja', 'Other'] as const;
export type Kind = (typeof KINDS)[number];
/** Kind and tab are one choice: `Other` files under Groceries. */
export const kindSeg = (k: Kind): Seg => (k === 'Pooja' ? 'Pooja kit' : k === 'Perfume' || k === 'Deo' ? 'Smell good' : 'Groceries');
/** The kind a new item starts with in a tab. */
export const segKind = (s: Seg): Kind => (s === 'Pooja kit' ? 'Pooja' : s === 'Smell good' ? 'Perfume' : 'Groceries');

export type Supply = BaseRecord & {
  name: string;
  kind: Kind;
  seg: Seg;
  /** How long one buy lasts, in days. Learned from the gaps between buys unless `lastsManual`. */
  lastsDays: number;
  /** The person set it, so learning leaves it alone until they ask for their pace back. */
  lastsManual: boolean;
  /** Ping when this much is left, in percent, 5 to 90. */
  remindAt: number;
  /** The person tapped Remind me. The ping rings on `remindDay`. */
  reminder: boolean;
  remindDay?: Day;
  /** The person has some but does not know when they bought it. Ends at the first buy. */
  stocked?: boolean;
};

export type Purchase = BaseRecord & { supplyId: Id; date: Day; price?: Money; size?: string; store?: string };

type SuppliesData = { items: Supply[]; purchases: Purchase[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    supplies: SuppliesData;
  }
}

export type PurchaseInput = { date: Day; price?: Money; size?: string; store?: string };

type Actions = {
  add: (s: Pick<Supply, 'name' | 'kind'> & Partial<Pick<Supply, 'lastsDays' | 'lastsManual' | 'remindAt' | 'stocked'>>) => Id;
  update: (id: Id, p: Partial<Omit<Supply, keyof BaseRecord>>) => void;
  /** Soft delete the item and its buys together. */
  remove: (id: Id) => void;
  restore: (id: Id) => void;
  /** Log a buy. Learns the pace and ends any reminder. */
  addPurchase: (supplyId: Id, p: PurchaseInput) => Id;
  updatePurchase: (id: Id, p: Partial<PurchaseInput>) => void;
  removePurchase: (id: Id) => void;
  restorePurchase: (id: Id) => void;
  /** Give the item its learned pace back. */
  usePace: (id: Id) => void;
};

/** A fresh install: nothing tracked. */
export const empty = (): SuppliesData => ({ items: [], purchases: [] });

/** The sample groceries, perfumes and pooja items from the Refill radar artboards, dated relative to `at`. */
export const seed = (at: Ms): SuppliesData => {
  const t = dayKey(at);
  const inr = (n: number): Money => ({ minor: n * 100, currency: 'INR' });
  const items: Supply[] = [];
  const purchases: Purchase[] = [];
  const add = (name: string, kind: Kind, lastsDays: number, buys: [number, number, string?, string?][], reminder = false) => {
    const id = `seed:supplies:${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
    items.push({ id, createdAt: at, updatedAt: at, deletedAt: null, name, kind, seg: kindSeg(kind), lastsDays, lastsManual: false, remindAt: 25, reminder, ...(reminder ? { remindDay: addDays(t, 1) } : {}) });
    buys.forEach(([ago, price, size, store], i) => purchases.push({ id: `${id}:buy:${i}`, createdAt: at, updatedAt: at, deletedAt: null, supplyId: id, date: addDays(t, -ago), price: inr(price), ...(size ? { size } : {}), ...(store ? { store } : {}) }));
  };
  add('Toor dal', 'Groceries', 14, [[11, 180, '1 kg', 'Lulu']]);
  add('Tea', 'Groceries', 26, [[19, 280, '500 g', 'Lulu']]);
  add('Atta', 'Groceries', 21, [[11, 320, '5 kg', 'Lulu']]);
  add('Basmati rice', 'Groceries', 45, [[24, 650, '5 kg', 'Lulu']]);
  add('Body deo', 'Deo', 34, [[29, 299, undefined, 'Nykaa']]);
  add('Oud perfume', 'Perfume', 140, [[98, 3200, '100 ml', 'Mall store']]);
  add('Roll-on', 'Deo', 112, [[52, 249, undefined, 'Nykaa']]);
  add('Gym deo', 'Deo', 104, [[14, 199, undefined, 'Nykaa']]);
  add('Agarbatti', 'Pooja', 22, [[19, 120, undefined, 'Pooja store, Karama']], true);
  add('Kesar', 'Pooja', 82, [[68, 450, '1 g', 'Pooja store, Karama'], [164, 420, '1 g', 'Pooja store, Karama'], [281, 400, '1 g', 'Online']]);
  add('Ghee for diya', 'Pooja', 68, [[38, 650, '1 L', 'Pooja store, Karama']]);
  add('Sindoor', 'Pooja', 237, [[117, 60, undefined, 'Pooja store, Karama']]);
  return { items, purchases };
};

const mapItem = (id: Id, f: (s: Supply) => Supply) => (s: Supply) => (s.id === id ? f(s) : s);

/** After a buy changes: learn the pace again, unless the person set it themselves. */
function relearn(st: SuppliesData, supplyId: Id | undefined): SuppliesData {
  if (!supplyId) return st;
  const pace = learnedPace(st.purchases.filter((p) => p.supplyId === supplyId && p.deletedAt === null));
  if (!pace) return st;
  return { ...st, items: st.items.map(mapItem(supplyId, (s) => (s.lastsManual ? s : touch(s, { lastsDays: Math.max(1, Math.round(pace)) })))) };
}

export const useSupplies = persisted('supplies', {
  version: 3,
  empty,
  seed,
  migrations: {
    2: (old) => dropV1Seed(old as never) as never,
    3: (old, ctx) => migrateV3(old as never, ctx.now) as never,
  },
  actions: (set, get): Actions => ({
    add: (s) => {
      const rec = create<Supply>({
        name: s.name.trim(), kind: s.kind, seg: kindSeg(s.kind), lastsDays: s.lastsDays ?? DEFAULT_LASTS[s.kind],
        lastsManual: s.lastsManual ?? false, remindAt: s.remindAt ?? 25, reminder: false, ...(s.stocked ? { stocked: true } : {}),
      });
      set((st) => ({ items: [...st.items, rec] }));
      return rec.id;
    },
    update: (id, p) => set((st) => ({ items: st.items.map(mapItem(id, (s) => touch(s, p.kind ? { ...p, seg: kindSeg(p.kind) } : p))) })),
    remove: (id) => {
      const at = now();
      set((st) => ({
        items: st.items.map(mapItem(id, (s) => remove(s, at))),
        purchases: st.purchases.map((p) => (p.supplyId === id && p.deletedAt === null ? remove(p, at) : p)),
      }));
    },
    restore: (id) => {
      const gone = get().items.find((s) => s.id === id)?.deletedAt;
      set((st) => ({
        items: st.items.map(mapItem(id, (s) => unremove(s))),
        purchases: st.purchases.map((p) => (p.supplyId === id && p.deletedAt === gone && gone !== null ? unremove(p) : p)),
      }));
    },
    addPurchase: (supplyId, p) => {
      const rec = create<Purchase>({ supplyId, ...p });
      set((st) => {
        const buys = newestFirst([...st.purchases.filter((x) => x.supplyId === supplyId && x.deletedAt === null), rec]);
        const pace = learnedPace(buys);
        return {
          purchases: [...st.purchases, rec],
          items: st.items.map(mapItem(supplyId, (s) => touch(s, { reminder: false, remindDay: undefined, stocked: undefined, ...(pace && !s.lastsManual ? { lastsDays: Math.max(1, Math.round(pace)) } : {}) }))),
        };
      });
      return rec.id;
    },
    updatePurchase: (id, p) => set((st) => relearn({ ...st, purchases: st.purchases.map((x) => (x.id === id ? touch(x, p) : x)) }, st.purchases.find((x) => x.id === id)?.supplyId)),
    removePurchase: (id) => set((st) => relearn({ ...st, purchases: st.purchases.map((x) => (x.id === id ? remove(x) : x)) }, st.purchases.find((x) => x.id === id)?.supplyId)),
    restorePurchase: (id) => set((st) => relearn({ ...st, purchases: st.purchases.map((x) => (x.id === id ? unremove(x) : x)) }, st.purchases.find((x) => x.id === id)?.supplyId)),
    usePace: (id) => {
      const pace = learnedPace(get().purchases.filter((p) => p.supplyId === id && p.deletedAt === null));
      set((st) => ({ items: st.items.map(mapItem(id, (s) => touch(s, { lastsManual: false, ...(pace ? { lastsDays: Math.max(1, Math.round(pace)) } : {}) }))) }));
    },
  }),
});

/** One live supply, or undefined. Never another supply in its place. */
export function useSupply(id: string | undefined): Supply | undefined {
  return useSupplies((st) => st.items.find((s) => s.id === id && s.deletedAt === null));
}
