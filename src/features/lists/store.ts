import { dropSeedStep, persisted, uid } from '@/lib/store';

export const AISLES = ['Dairy', 'Fruit', 'Veg', 'Home', 'Snacks', 'Other'] as const;
export const PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type ListSeg = 'Shopping' | 'Wishlist';

export type ShopItem = { id: string; name: string; aisle: string; qty: number; note: string; photo?: string; done: boolean };
export type WishItem = { id: string; name: string; link: string; priority: string; note: string; photo?: string };
export type PackItem = { id: string; name: string; sub: string; done: boolean };
export type Trip = { id: string; place: string; from: string; to: string; items: PackItem[] };
export type Template = { id: string; name: string; items: { name: string; sub: string }[]; savedAt: string };

type ListsData = {
  seg: ListSeg;
  shop: ShopItem[];
  wish: WishItem[];
  trips: Trip[];
  templates: Template[];
};
type ListsActions = {
  setSeg: (s: ListSeg) => void;
  addShop: (i: Omit<ShopItem, 'id' | 'done'>) => void;
  addWish: (i: Omit<WishItem, 'id'>) => void;
  toggleShop: (id: string) => void;
  removeShop: (id: string) => void;
  removeWish: (id: string) => void;
  /** Wishlist to shopping list in one tap. */
  wishToShop: (id: string) => void;
  togglePack: (tripId: string, id: string) => void;
  removePack: (tripId: string, id: string) => void;
  saveTemplate: (tripId: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    lists: ListsData;
  }
}

const shop = (id: string, name: string, aisle: string, done = false): ShopItem => ({ id, name, aisle, qty: 1, note: '', done });

/** The Mumbai trip from the canvas: 14 to 16 December, 2 nights. */
const mumbai: Trip = {
  id: 'mumbai',
  place: 'Mumbai',
  from: '2026-12-14T00:00:00',
  to: '2026-12-16T00:00:00',
  items: [
    { id: 'p1', name: '3 shirts', sub: 'From your wardrobe', done: true },
    { id: 'p2', name: '2 jeans', sub: '', done: false },
    { id: 'p3', name: 'Running shoes', sub: 'Gym on day 2', done: false },
    { id: 'p4', name: 'Vitamin D', sub: 'From your medicine cabinet', done: false },
    { id: 'p5', name: 'Charger', sub: '', done: true },
    { id: 'p6', name: 'Flight ticket', sub: 'In your vault', done: true },
  ],
};

const mapTrip = (trips: Trip[], tripId: string, f: (t: Trip) => Trip) => trips.map((t) => (t.id === tripId ? f(t) : t));

/** A fresh install: empty lists. */
export const empty = (): ListsData => ({ seg: 'Shopping', shop: [], wish: [], trips: [], templates: [] });

/** Sample shopping list, wishlist and the Mumbai trip from the Lists artboards. */
export const seed = (): ListsData => ({
  seg: 'Shopping',
  shop: [shop('milk', 'Milk', 'Dairy'), shop('bananas', 'Bananas', 'Fruit'), shop('dishwash', 'Dishwash', 'Home'), shop('curd', 'Curd', 'Dairy', true)],
  wish: [
    { id: 'shoes', name: 'Running shoes', link: 'https://', priority: 'High', note: '' },
    { id: 'lamp', name: 'Desk lamp', link: '', priority: 'Medium', note: 'Seen at the mall', photo: 'sample' },
    { id: 'anc', name: 'Noise cancelling headphones', link: 'https://', priority: 'Low', note: 'Wait for a sale' },
  ],
  trips: [mumbai],
  templates: [],
});

export const useLists = persisted('lists', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set, get): ListsActions => ({
    setSeg: (seg) => set({ seg }),
    addShop: (i) => set((s) => ({ shop: [{ ...i, id: uid(), done: false }, ...s.shop] })),
    addWish: (i) => set((s) => ({ wish: [{ ...i, id: uid() }, ...s.wish] })),
    toggleShop: (id) => set((s) => ({ shop: s.shop.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) })),
    removeShop: (id) => set((s) => ({ shop: s.shop.filter((i) => i.id !== id) })),
    removeWish: (id) => set((s) => ({ wish: s.wish.filter((i) => i.id !== id) })),
    wishToShop: (id) => {
      const w = get().wish.find((i) => i.id === id);
      if (!w) return;
      set((s) => ({
        wish: s.wish.filter((i) => i.id !== id),
        shop: [{ id: uid(), name: w.name, aisle: 'Wishlist', qty: 1, note: w.note, photo: w.photo === 'sample' ? undefined : w.photo, done: false }, ...s.shop],
        seg: 'Shopping',
      }));
    },
    togglePack: (tripId, id) => set((s) => ({ trips: mapTrip(s.trips, tripId, (t) => ({ ...t, items: t.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) })) })),
    removePack: (tripId, id) => set((s) => ({ trips: mapTrip(s.trips, tripId, (t) => ({ ...t, items: t.items.filter((i) => i.id !== id) })) })),
    saveTemplate: (tripId) => {
      const t = get().trips.find((x) => x.id === tripId);
      if (!t) return;
      const tpl: Template = { id: uid(), name: t.place, items: t.items.map(({ name, sub }) => ({ name, sub })), savedAt: new Date().toISOString() };
      set((s) => ({ templates: [tpl, ...s.templates.filter((x) => x.name !== t.place)] }));
    },
  }),
});

/** Nights between the trip's first and last day. */
export const nights = (t: Trip) => Math.round((new Date(t.to).getTime() - new Date(t.from).getTime()) / 86_400_000);

/** Wishlist sub line: 'High priority' or the note. */
export const wishSub = (w: WishItem) => (w.priority === 'High' ? ['High priority', w.note].filter(Boolean).join(', ') : w.note);

/** Wishlist right side: Link, else Photo. */
export const wishExtra = (w: WishItem) => (w.link ? 'Link' : w.photo ? 'Photo' : '');
