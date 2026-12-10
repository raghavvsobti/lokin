/** The lists as builds before the lists rewrite saved them (store version 2). Only migrations read this. */
export type LegacyShop = { id: string; name: string; aisle: string; qty: number; note: string; photo?: string; done: boolean };
export type LegacyWish = { id: string; name: string; link: string; priority: string; note: string; photo?: string };
export type LegacyPack = { id: string; name: string; sub: string; done: boolean };
export type LegacyTrip = { id: string; place: string; from: string; to: string; items: LegacyPack[] };
export type LegacyTemplate = { id: string; name: string; items: { name: string; sub: string }[]; savedAt: string };
export type LegacyLists = { seg: string; shop: LegacyShop[]; wish: LegacyWish[]; trips: LegacyTrip[]; templates: LegacyTemplate[] };

const shop = (id: string, name: string, aisle: string, done = false): LegacyShop => ({ id, name, aisle, qty: 1, note: '', done });

/** The v1 sample lists, so migration 2 can drop the rows the user never changed. */
export const legacySeed = (): LegacyLists => ({
  seg: 'Shopping',
  shop: [shop('milk', 'Milk', 'Dairy'), shop('bananas', 'Bananas', 'Fruit'), shop('dishwash', 'Dishwash', 'Home'), shop('curd', 'Curd', 'Dairy', true)],
  wish: [
    { id: 'shoes', name: 'Running shoes', link: 'https://', priority: 'High', note: '' },
    { id: 'lamp', name: 'Desk lamp', link: '', priority: 'Medium', note: 'Seen at the mall', photo: 'sample' },
    { id: 'anc', name: 'Noise cancelling headphones', link: 'https://', priority: 'Low', note: 'Wait for a sale' },
  ],
  trips: [
    {
      id: 'mumbai', place: 'Mumbai', from: '2026-12-14T00:00:00', to: '2026-12-16T00:00:00',
      items: [
        { id: 'p1', name: '3 shirts', sub: 'From your wardrobe', done: true },
        { id: 'p2', name: '2 jeans', sub: '', done: false },
        { id: 'p3', name: 'Running shoes', sub: 'Gym on day 2', done: false },
        { id: 'p4', name: 'Vitamin D', sub: 'From your medicine cabinet', done: false },
        { id: 'p5', name: 'Charger', sub: '', done: true },
        { id: 'p6', name: 'Flight ticket', sub: 'In your vault', done: true },
      ],
    },
  ],
  templates: [],
});
