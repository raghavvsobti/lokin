import { newId, seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, live, remove as tombstone, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { addDays, dayKey, diffDays, now, type Day, type Ms } from '@/lib/time';
import type { LegacyLists, LegacyPack, LegacyShop, LegacyTemplate, LegacyTrip, LegacyWish } from './legacy';
import { legacySeed } from './legacy';

export const AISLES = ['Dairy', 'Fruit', 'Veg', 'Home', 'Snacks', 'Other', 'Pantry', 'Personal care', 'Pooja'] as const;
export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type Priority = (typeof PRIORITIES)[number];
export type ListSeg = 'Shopping' | 'Wishlist';
export type ShopSource = 'manual' | 'quick' | 'wish' | 'supply';
export type PackSource = 'manual' | 'wardrobe' | 'vault' | 'medicine' | 'template';

export type ShopItem = BaseRecord & {
  name: string;
  aisle: string;
  qty: number;
  note: string;
  photo: MediaRef | null;
  done: boolean;
  doneAt: Ms | null;
  source: ShopSource;
  /** The supply this item was made for. At most one open item per supply. */
  sourceId: string | null;
  lastPrice: { minor: number; currency: string } | null;
};
export type WishItem = BaseRecord & { name: string; link: string; priority: Priority; note: string; photo: MediaRef | null; movedAt: Ms | null };
export type PackItem = BaseRecord & { name: string; sub: string; done: boolean; source: PackSource; refIds: string[] };
export type Trip = BaseRecord & { place: string; from: Day; to: Day; ticketDocId: string | null; items: PackItem[] };
export type Template = BaseRecord & { name: string; items: { name: string; sub: string; source: PackSource }[] };

type ListsData = {
  seg: ListSeg;
  shop: ShopItem[];
  wish: WishItem[];
  trips: Trip[];
  templates: Template[];
  /** Aisles the user added. */
  aisles: string[];
};

export type ShopInput = { name: string; aisle: string; qty: number; note: string; photo?: MediaRef | null; source?: ShopSource; sourceId?: string | null; lastPrice?: ShopItem['lastPrice'] };
export type WishInput = { name: string; link: string; priority: Priority; note: string; photo?: MediaRef | null };
export type PackInput = { name: string; sub?: string; source?: PackSource; refIds?: string[] };

type ListsActions = {
  setSeg: (s: ListSeg) => void;
  addShop: (i: ShopInput) => string;
  updateShop: (id: string, p: Partial<Omit<ShopItem, keyof BaseRecord>>) => void;
  toggleShop: (id: string) => void;
  removeShop: (id: string) => void;
  restoreShop: (id: string) => void;
  /** Soft delete every ticked item. Returns their ids. */
  clearBought: () => string[];
  restoreMany: (ids: string[]) => void;
  addWish: (i: WishInput) => string;
  updateWish: (id: string, p: Partial<Omit<WishItem, keyof BaseRecord>>) => void;
  removeWish: (id: string) => void;
  restoreWish: (id: string) => void;
  /** Wish to shopping, aisle Other. The wish goes only after the item exists. Returns the new item id. */
  moveWish: (id: string) => string | null;
  undoMoveWish: (wishId: string, shopId: string) => void;
  addAisle: (name: string) => void;
  addTrip: (t: { place: string; from: Day; to: Day; ticketDocId?: string | null; items: PackInput[] }) => string;
  updateTrip: (id: string, p: Partial<Pick<Trip, 'place' | 'from' | 'to' | 'ticketDocId'>>) => void;
  removeTrip: (id: string) => void;
  restoreTrip: (id: string) => void;
  duplicateTrip: (id: string, from: Day, to: Day) => string | null;
  togglePack: (tripId: string, id: string) => void;
  addPack: (tripId: string, i: PackInput) => string | null;
  removePack: (tripId: string, id: string) => void;
  restorePack: (tripId: string, id: string) => void;
  saveTemplate: (tripId: string) => string | null;
  removeTemplate: (id: string) => void;
  /** Drop a supply link when the supply is deleted. */
  detachSource: (sourceId: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    lists: ListsData;
  }
}

/** A fresh install: empty lists. */
export const empty = (): ListsData => ({ seg: 'Shopping', shop: [], wish: [], trips: [], templates: [], aisles: [] });

const mkShop = (i: ShopInput, stamp: Ms, id?: string): ShopItem =>
  create<ShopItem>({ id, name: i.name, aisle: i.aisle, qty: i.qty, note: i.note, photo: i.photo ?? null, done: false, doneAt: null, source: i.source ?? 'manual', sourceId: i.sourceId ?? null, lastPrice: i.lastPrice ?? null }, stamp);
const mkPack = (i: PackInput, stamp: Ms): PackItem => create<PackItem>({ name: i.name, sub: i.sub ?? '', done: false, source: i.source ?? 'manual', refIds: i.refIds ?? [] }, stamp);

const mapTrip = (trips: Trip[], id: string, f: (t: Trip, stamp: Ms) => Trip): Trip[] => {
  const stamp = now();
  return trips.map((t) => (t.id === id ? f(t, stamp) : t));
};

/** Sample shopping list, wishlist and a trip from the Lists and Packing artboards. Dates are relative to `at`. */
export const seed = (at: Ms): ListsData => {
  const today = dayKey(at);
  const id = (s: string) => seedId('lists', s);
  const shop = (slug: string, name: string, aisle: string, done = false): ShopItem => ({ ...mkShop({ name, aisle, qty: 1, note: '' }, at, id(slug)), done, doneAt: done ? at : null });
  const wish = (slug: string, name: string, link: string, priority: Priority, note: string): WishItem => create<WishItem>({ id: id(slug), name, link, priority, note, photo: null, movedAt: null }, at);
  const pack = (slug: string, name: string, sub: string, done: boolean, source: PackSource): PackItem => ({ ...create<PackItem>({ id: id(slug), name, sub, done, source, refIds: [] }, at) });
  return {
    seg: 'Shopping',
    shop: [shop('milk', 'Milk', 'Dairy'), shop('bananas', 'Bananas', 'Fruit'), shop('dishwash', 'Dishwash', 'Home'), shop('curd', 'Curd', 'Dairy', true)],
    wish: [wish('shoes', 'Running shoes', '', 'High', ''), wish('lamp', 'Desk lamp', '', 'Medium', 'Seen at the mall'), wish('anc', 'Noise cancelling headphones', '', 'Low', 'Wait for a sale')],
    trips: [
      create<Trip>({
        id: id('mumbai'), place: 'Mumbai', from: addDays(today, 4), to: addDays(today, 6), ticketDocId: null,
        items: [
          pack('p1', '3 shirts', 'From your wardrobe', true, 'wardrobe'), pack('p2', '2 jeans', '', false, 'manual'), pack('p3', 'Running shoes', 'Gym on day 2', false, 'manual'),
          pack('p4', 'Vitamin D', 'From your medicine cabinet', false, 'medicine'), pack('p5', 'Charger', '', true, 'manual'), pack('p6', 'Flight ticket', 'In your vault', true, 'vault'),
        ],
      }, at),
    ],
    templates: [],
    aisles: [],
  };
};

const dayOf = (iso: string): Day => iso.slice(0, 10);
const at = (iso?: string): Ms => Date.parse(iso ?? '') || 0;

/** Version 2 had no record fields, no source and local date strings. Version 3 adds them. Photos were cache uris and are dropped. */
export function migrateV3(old: Record<string, unknown>): Record<string, unknown> {
  const o = old as Partial<LegacyLists>;
  const stamp = now();
  const shop: ShopItem[] = (o.shop ?? []).filter((i): i is LegacyShop => !!i && typeof i.id === 'string').map((i) => ({
    id: i.id, createdAt: stamp, updatedAt: stamp, deletedAt: null, name: i.name, aisle: AISLES.includes(i.aisle as never) ? i.aisle : i.aisle === 'Wishlist' ? 'Other' : i.aisle || 'Other',
    qty: i.qty || 1, note: i.note ?? '', photo: null, done: !!i.done, doneAt: i.done ? stamp : null, source: 'manual', sourceId: null, lastPrice: null,
  }));
  const wish: WishItem[] = (o.wish ?? []).filter((i): i is LegacyWish => !!i && typeof i.id === 'string').map((i) => ({
    id: i.id, createdAt: stamp, updatedAt: stamp, deletedAt: null, name: i.name, link: /^https?:\/\/\S+\.\S+/.test(i.link ?? '') ? i.link : '', priority: (PRIORITIES as readonly string[]).includes(i.priority) ? (i.priority as Priority) : 'Medium',
    note: i.note ?? '', photo: null, movedAt: null,
  }));
  const trips: Trip[] = (o.trips ?? []).filter((t): t is LegacyTrip => !!t && typeof t.id === 'string').map((t) => ({
    id: t.id, createdAt: stamp, updatedAt: stamp, deletedAt: null, place: t.place, from: dayOf(t.from), to: dayOf(t.to), ticketDocId: null,
    items: (t.items ?? []).map((p: LegacyPack) => ({ id: p.id, createdAt: stamp, updatedAt: stamp, deletedAt: null, name: p.name, sub: p.sub ?? '', done: !!p.done, source: 'manual', refIds: [] })),
  }));
  const templates: Template[] = (o.templates ?? []).filter((t): t is LegacyTemplate => !!t && typeof t.id === 'string').map((t) => ({
    id: t.id, createdAt: at(t.savedAt) || stamp, updatedAt: at(t.savedAt) || stamp, deletedAt: null, name: t.name, items: (t.items ?? []).map((i) => ({ name: i.name, sub: i.sub ?? '', source: 'template' as PackSource })),
  }));
  return { seg: o.seg === 'Wishlist' ? 'Wishlist' : 'Shopping', shop, wish, trips, templates, aisles: [] };
}

const byPriority = (a: WishItem, b: WishItem) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || b.createdAt - a.createdAt;

/** Wishlist order: High, Medium, Low, then newest. */
export const sortedWishes = (wish: readonly WishItem[]): WishItem[] => [...live(wish)].sort(byPriority);

export const useLists = persisted('lists', {
  version: 3,
  empty,
  seed,
  local: ['seg'],
  media: (d): MediaRef[] => [...d.shop.flatMap((i) => (i.photo ? [i.photo] : [])), ...d.wish.flatMap((i) => (i.photo ? [i.photo] : []))],
  migrations: {
    2: dropSeedStep(legacySeed as never, (() => ({ seg: 'Shopping', shop: [], wish: [], trips: [], templates: [] })) as never),
    3: (old) => migrateV3(old),
  },
  actions: (set, get): ListsActions => ({
    setSeg: (seg) => set({ seg }),
    addShop: (i) => {
      const rec = mkShop(i, now());
      set((s) => ({ shop: [rec, ...s.shop] }));
      return rec.id;
    },
    updateShop: (id, p) => set((s) => ({ shop: s.shop.map((i) => (i.id === id ? touch(i, p) : i)) })),
    toggleShop: (id) => set((s) => ({ shop: s.shop.map((i) => (i.id === id ? touch(i, { done: !i.done, doneAt: i.done ? null : now() }) : i)) })),
    removeShop: (id) => set((s) => ({ shop: s.shop.map((i) => (i.id === id ? tombstone(i) : i)) })),
    restoreShop: (id) => set((s) => ({ shop: s.shop.map((i) => (i.id === id ? unremove(i) : i)) })),
    clearBought: () => {
      const stamp = now();
      const ids = live(get().shop).filter((i) => i.done).map((i) => i.id);
      set((s) => ({ shop: s.shop.map((i) => (ids.includes(i.id) ? tombstone(i, stamp) : i)) }));
      return ids;
    },
    restoreMany: (ids) => set((s) => ({ shop: s.shop.map((i) => (ids.includes(i.id) ? unremove(i) : i)) })),
    addWish: (i) => {
      const rec = create<WishItem>({ name: i.name, link: i.link, priority: i.priority, note: i.note, photo: i.photo ?? null, movedAt: null });
      set((s) => ({ wish: [rec, ...s.wish] }));
      return rec.id;
    },
    updateWish: (id, p) => set((s) => ({ wish: s.wish.map((i) => (i.id === id ? touch(i, p) : i)) })),
    removeWish: (id) => set((s) => ({ wish: s.wish.map((i) => (i.id === id ? tombstone(i) : i)) })),
    restoreWish: (id) => set((s) => ({ wish: s.wish.map((i) => (i.id === id ? unremove(i) : i)) })),
    moveWish: (id) => {
      const w = live(get().wish).find((i) => i.id === id);
      if (!w) return null;
      const item = mkShop({ name: w.name, aisle: 'Other', qty: 1, note: w.note, photo: w.photo, source: 'wish' }, now());
      // The shopping item goes in first. The wish is only marked moved once it exists.
      set((s) => ({ shop: [item, ...s.shop] }));
      if (!get().shop.some((i) => i.id === item.id)) return null;
      set((s) => ({ wish: s.wish.map((i) => (i.id === id ? { ...tombstone(i), movedAt: now() } : i)) }));
      return item.id;
    },
    undoMoveWish: (wishId, shopId) =>
      set((s) => ({ shop: s.shop.map((i) => (i.id === shopId ? tombstone(i) : i)), wish: s.wish.map((i) => (i.id === wishId ? { ...unremove(i), movedAt: null } : i)) })),
    addAisle: (name) => set((s) => (s.aisles.includes(name) || (AISLES as readonly string[]).includes(name) ? s : { aisles: [...s.aisles, name] })),
    addTrip: (t) => {
      const stamp = now();
      const rec = create<Trip>({ place: t.place, from: t.from, to: t.to, ticketDocId: t.ticketDocId ?? null, items: t.items.map((i) => mkPack(i, stamp)) }, stamp);
      set((s) => ({ trips: [...s.trips, rec] }));
      return rec.id;
    },
    updateTrip: (id, p) => set((s) => ({ trips: mapTrip(s.trips, id, (t, st) => touch(t, p, st)) })),
    removeTrip: (id) => set((s) => ({ trips: s.trips.map((t) => (t.id === id ? tombstone(t) : t)) })),
    restoreTrip: (id) => set((s) => ({ trips: s.trips.map((t) => (t.id === id ? unremove(t) : t)) })),
    duplicateTrip: (id, from, to) => {
      const t = live(get().trips).find((x) => x.id === id);
      if (!t) return null;
      const stamp = now();
      const rec = create<Trip>({ place: t.place, from, to, ticketDocId: null, items: live(t.items).map((i) => mkPack({ name: i.name, sub: i.sub, source: i.source, refIds: i.refIds }, stamp)) }, stamp);
      set((s) => ({ trips: [...s.trips, rec] }));
      return rec.id;
    },
    togglePack: (tripId, id) => set((s) => ({ trips: mapTrip(s.trips, tripId, (t, st) => touch({ ...t, items: t.items.map((i) => (i.id === id ? touch(i, { done: !i.done }, st) : i)) }, {}, st)) })),
    addPack: (tripId, i) => {
      const rec = mkPack(i, now());
      if (!get().trips.some((t) => t.id === tripId)) return null;
      set((s) => ({ trips: mapTrip(s.trips, tripId, (t, st) => touch({ ...t, items: [...t.items, rec] }, {}, st)) }));
      return rec.id;
    },
    removePack: (tripId, id) => set((s) => ({ trips: mapTrip(s.trips, tripId, (t, st) => ({ ...t, updatedAt: st, items: t.items.map((i) => (i.id === id ? tombstone(i, st) : i)) })) })),
    restorePack: (tripId, id) => set((s) => ({ trips: mapTrip(s.trips, tripId, (t, st) => ({ ...t, updatedAt: st, items: t.items.map((i) => (i.id === id ? unremove(i, st) : i)) })) })),
    saveTemplate: (tripId) => {
      const t = get().trips.find((x) => x.id === tripId);
      if (!t) return null;
      const stamp = now();
      const tpl = create<Template>({ name: t.place, items: live(t.items).map((i) => ({ name: i.name, sub: i.sub, source: 'template' as PackSource })) }, stamp);
      set((s) => ({ templates: [tpl, ...s.templates.filter((x) => x.name.toLowerCase() !== t.place.toLowerCase())] }));
      return tpl.id;
    },
    removeTemplate: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),
    detachSource: (sourceId) => set((s) => ({ shop: s.shop.map((i) => (i.sourceId === sourceId ? touch(i, { sourceId: null, source: 'manual' }) : i)) })),
  }),
});

/* ---------- derived values ---------- */

/** Whole calendar nights between the two days. */
export const nights = (t: Pick<Trip, 'from' | 'to'>): number => diffDays(t.from, t.to);

/** A trip that has not ended: today or later. */
export const isUpcoming = (t: Pick<Trip, 'to'>, today: Day = dayKey()): boolean => t.to >= today;

export const tripUnpacked = (t: Trip): number => live(t.items).filter((i) => !i.done).length;

/** Wishlist sub line: 'High priority' or the note. */
export const wishSub = (w: WishItem): string => (w.priority === 'High' ? ['High priority', w.note].filter(Boolean).join(', ') : w.note);

export { newId };
