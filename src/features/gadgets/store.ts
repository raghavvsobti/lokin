import type { FileRef } from '@/features/home/device';
import { seedDay, type ISODay } from '@/features/home/dates';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export const GADGET_TYPES = ['Phone', 'Laptop', 'Audio', 'Watch', 'Other'] as const;
export type GadgetType = (typeof GADGET_TYPES)[number];

export type Gadget = {
  id: string;
  name: string;
  type: GadgetType;
  /** Short line under the title. */
  note?: string;
  photos: string[];
  bill?: FileRef;
  boughtOn: ISODay;
  price: number;
  store: string;
  model: string;
  serial: string;
  warrantyUntil?: ISODay;
  /** Ping a month before the warranty ends. */
  warrantyRemind: boolean;
  remindId?: string | null;
  services: { date: ISODay; what: string; price: number }[];
};

type GadgetsData = { items: Gadget[] };
type GadgetsActions = {
  add: (g: Omit<Gadget, 'id'>) => string;
  update: (id: string, p: Partial<Gadget>) => void;
  remove: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    gadgets: GadgetsData;
  }
}

const seedGadgets = (): Gadget[] => [
  {
    id: 'laptop', name: 'Laptop', type: 'Laptop', note: 'Work and everything else', photos: [],
    bill: { uri: '', name: 'Croma bill', pages: 1 }, boughtOn: seedDay('2025-03-12'), price: 84990, store: 'Croma, Bandra',
    model: '14 inch, 16 GB', serial: 'C02XK4R8MD6T', warrantyUntil: seedDay('2026-03-12'), warrantyRemind: true,
    services: [{ date: seedDay('2025-09-20'), what: 'Keyboard cleaning', price: 0 }],
  },
  {
    id: 'phone', name: 'Phone', type: 'Phone', photos: [], boughtOn: seedDay('2024-09-21'), price: 69900, store: 'Apple store, BKC',
    model: '128 GB, purple', serial: 'F2LZ81QKN72J', warrantyUntil: seedDay('2025-09-21'), warrantyRemind: false, services: [],
  },
  {
    id: 'headphones', name: 'Headphones', type: 'Audio', photos: [], bill: { uri: '', name: 'Amazon invoice', pages: 1 }, boughtOn: seedDay('2025-01-18'),
    price: 24990, store: 'Amazon', model: 'Over-ear, noise cancelling', serial: 'SN4471902283', warrantyUntil: seedDay('2027-01-18'), warrantyRemind: true, services: [],
  },
  {
    id: 'watch', name: 'Watch', type: 'Watch', photos: [], bill: { uri: '', name: 'Reliance Digital bill', pages: 1 }, boughtOn: seedDay('2025-06-07'),
    price: 32900, store: 'Reliance Digital', model: '45 mm, GPS', serial: 'H4TQ90PLX1', warrantyUntil: seedDay('2026-06-07'), warrantyRemind: true, services: [],
  },
];

/** A fresh install: no gadgets. */
export const empty = (): GadgetsData => ({ items: [] });

/** Sample gadgets from the Gadgets artboards. */
export const seed = (): GadgetsData => ({ items: seedGadgets() });

export const useGadgets = persisted('gadgets', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): GadgetsActions => ({
    add: (g) => {
      const id = uid();
      set((s) => ({ items: [...s.items, { ...g, id }] }));
      return id;
    },
    update: (id, p) => set((s) => ({ items: s.items.map((g) => (g.id === id ? { ...g, ...p } : g)) })),
    remove: (id) => set((s) => ({ items: s.items.filter((g) => g.id !== id) })),
  }),
});

export function useGadget(id: string | undefined) {
  return useGadgets((s) => s.items.find((g) => g.id === id) ?? s.items[0]);
}
