import type { MediaRef } from '@/lib/media';
import type { Money } from '@/lib/format';
import { newId, type Id } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord, type New } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, addMonths, atMin, dayKey, diffDays, now, type Day, type Ms } from '@/lib/time';
import { PING_MIN } from '@/features/care/util';
import { dropV1Seed, migrateV3 } from './legacy';

export const GADGET_TYPES = ['Phone', 'Laptop', 'Audio', 'Watch', 'Other'] as const;
export type GadgetType = (typeof GADGET_TYPES)[number];

export type Gadget = BaseRecord & {
  name: string;
  type: GadgetType;
  /** Short line under the title. */
  note?: string;
  photos: MediaRef[];
  bill?: MediaRef;
  boughtOn: Day;
  /** Unknown is absent, never 0. */
  price?: Money;
  store?: string;
  model?: string;
  serial?: string;
  warrantyUntil?: Day;
  /** Ping before the warranty ends. The ping day is `remindDay`. */
  warrantyRemind: boolean;
  remindDay?: Day;
  /** The user said this gadget needs no bill. */
  billDismissed?: boolean;
};

export type GadgetService = BaseRecord & { gadgetId: Id; date: Day; what: string; price?: Money };

type GadgetsData = { items: Gadget[]; services: GadgetService[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    gadgets: GadgetsData;
  }
}

/** The day a warranty ping rings: a month before the end, or the next 9 am when that is too late. */
export function warrantyPingDay(until: Day, at: Ms = now()): Day | null {
  const today = dayKey(at);
  if (until < today) return null;
  const month = addMonths(until, -1);
  if (month > today || (month === today && atMin(today, PING_MIN) > at)) return month;
  const next = atMin(today, PING_MIN) > at ? today : addDays(today, 1);
  return next <= until ? next : null;
}

/** The title a gadget shows: its name, or its type when it has none. */
export const gadgetTitle = (g: Pick<Gadget, 'name' | 'type'>): string => g.name.trim() || g.type;

type Actions = {
  add: (g: New<Gadget>) => Id;
  update: (id: Id, p: Partial<Omit<Gadget, keyof BaseRecord>>) => void;
  remove: (id: Id) => void;
  restore: (id: Id) => void;
  /** Turn the warranty ping on or off. Returns the day it will ring, or null. */
  setRemind: (id: Id, on: boolean) => Day | null;
  addService: (s: New<GadgetService>) => Id;
  removeService: (id: Id) => void;
  restoreService: (id: Id) => void;
};

/** A fresh install: no gadgets. */
export const empty = (): GadgetsData => ({ items: [], services: [] });

/** The sample gadgets from the Tech flex artboards, dated relative to `at`. */
export const seed = (at: Ms): GadgetsData => {
  const t = dayKey(at);
  const inr = (n: number): Money => ({ minor: n * 100, currency: 'INR' });
  const billOf = (slug: string, name: string): MediaRef => ({ id: `seed:gadgets:${slug}-bill`, path: `media/gadgets/seed-${slug}-bill.pdf`, kind: 'file', mime: 'application/pdf', bytes: 0, name, createdAt: at });
  const g = (slug: string, d: Omit<Gadget, keyof BaseRecord | 'warrantyRemind' | 'photos'> & { warrantyRemind?: boolean }): Gadget => ({
    id: `seed:gadgets:${slug}`, createdAt: at, updatedAt: at, deletedAt: null, photos: [], warrantyRemind: false, ...d,
  });
  const laptopEnds = addDays(t, 93);
  const items = [
    g('laptop', { name: 'Laptop', type: 'Laptop', note: 'Work and everything else', bill: billOf('laptop', 'Croma bill'), boughtOn: addDays(t, -272), price: inr(84990), store: 'Croma, Bandra', model: '14 inch, 16 GB', serial: 'C02XK4R8MD6T', warrantyUntil: laptopEnds, warrantyRemind: true, remindDay: addMonths(laptopEnds, -1) }),
    g('phone', { name: 'Phone', type: 'Phone', boughtOn: addDays(t, -444), price: inr(69900), store: 'Apple store, BKC', model: '128 GB, purple', serial: 'F2LZ81QKN72J', warrantyUntil: addDays(t, -78) }),
    g('headphones', { name: 'Headphones', type: 'Audio', bill: billOf('headphones', 'Amazon invoice'), boughtOn: addDays(t, -325), price: inr(24990), store: 'Amazon', model: 'Over-ear, noise cancelling', serial: 'SN4471902283', warrantyUntil: addDays(t, 405) }),
    g('watch', { name: 'Watch', type: 'Watch', bill: billOf('watch', 'Reliance Digital bill'), boughtOn: addDays(t, -185), price: inr(32900), store: 'Reliance Digital', model: '45 mm, GPS', serial: 'H4TQ90PLX1', warrantyUntil: addDays(t, 180) }),
  ];
  const services: GadgetService[] = [
    { id: 'seed:gadgets:laptop-service', createdAt: at, updatedAt: at, deletedAt: null, gadgetId: 'seed:gadgets:laptop', date: addDays(t, -80), what: 'Keyboard cleaning' },
  ];
  return { items, services };
};

export const useGadgets = persisted('gadgets', {
  version: 3,
  empty,
  seed,
  migrations: {
    2: (old) => dropV1Seed(old as never) as never,
    3: (old, ctx) => migrateV3(old as never, ctx.now) as never,
  },
  media: (d) => d.items.flatMap((g) => [...g.photos, ...(g.bill ? [g.bill] : [])]),
  actions: (set, get): Actions => ({
    add: (g) => {
      const rec = create<Gadget>(g);
      set((s) => ({ items: [...s.items, rec] }));
      return rec.id;
    },
    update: (id, p) => set((s) => ({
      items: s.items.map((g) => {
        if (g.id !== id) return g;
        // No warranty means no warranty ping: the switch goes off with the date.
        const cleared = 'warrantyUntil' in p && !p.warrantyUntil;
        return touch(g, cleared ? { ...p, warrantyRemind: false, remindDay: undefined } : p);
      }),
    })),
    remove: (id) => set((s) => ({ items: s.items.map((g) => (g.id === id ? remove(g) : g)) })),
    restore: (id) => set((s) => ({ items: s.items.map((g) => (g.id === id ? unremove(g) : g)) })),
    setRemind: (id, on) => {
      const g = get().items.find((x) => x.id === id);
      if (!g) return null;
      const day = on && g.warrantyUntil ? warrantyPingDay(g.warrantyUntil) : null;
      const patch: Partial<Gadget> = { warrantyRemind: on && !!day, remindDay: day ?? undefined };
      set((s) => ({ items: s.items.map((x) => (x.id === id ? touch(x, patch) : x)) }));
      return day;
    },
    addService: (x) => {
      const rec = create<GadgetService>(x);
      set((s) => ({ services: [...s.services, rec] }));
      return rec.id;
    },
    removeService: (id) => set((s) => ({ services: s.services.map((x) => (x.id === id ? remove(x) : x)) })),
    restoreService: (id) => set((s) => ({ services: s.services.map((x) => (x.id === id ? unremove(x) : x)) })),
  }),
});

/** One live gadget, or undefined. Never another gadget in its place. */
export function useGadget(id: string | undefined): Gadget | undefined {
  return useGadgets((s) => s.items.find((g) => g.id === id && g.deletedAt === null));
}

/** Live services of one gadget, newest first. */
export const servicesOf = (services: readonly GadgetService[], gadgetId: Id): GadgetService[] =>
  live(services).filter((s) => s.gadgetId === gadgetId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

/** Days from `today` to a day. Negative when past. */
export const daysTo = (day: Day, today: Day = dayKey()): number => diffDays(today, day);

export { newId };
