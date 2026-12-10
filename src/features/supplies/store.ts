import { addDays, daysAgo, daysBetween, fmtShort, group, rupees, seedDay, span, type ISODay } from '@/features/home/dates';
import { cancel, scheduleOn } from '@/features/home/device';
import { useInbox } from '@/lib/inbox';
import { scheduleDaily } from '@/lib/notify';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export const SEGS = ['Groceries', 'Smell good', 'Pooja kit'] as const;
export type Seg = (typeof SEGS)[number];
export const KINDS = ['Perfume', 'Deo', 'Pooja', 'Other'] as const;
export type Kind = (typeof KINDS)[number];
export const kindSeg = (k: Kind): Seg => (k === 'Pooja' ? 'Pooja kit' : k === 'Other' ? 'Groceries' : 'Smell good');

export type Purchase = { id: string; date: ISODay; price: number; size: string; store: string };

export type Supply = {
  id: string;
  name: string;
  kind: Kind;
  seg: Seg;
  /** Newest first. */
  buys: Purchase[];
  /** How long one buy lasts. Learned from the gaps between buys. */
  lastsDays: number;
  /** Ping when this much is left, in percent. */
  remindAt: number;
  /** One-off ping when the item reaches remindAt. */
  autoId?: string | null;
  /** Daily nag set with Remind, until the next buy. */
  reminder: boolean;
  remindId?: string | null;
};

export type Trip = { id: string; store: string; date: ISODay; items: number; total: number };

/** How much is left and when it runs out, from the last buy and the usual pace. */
export function level(s: Supply) {
  const last = s.buys[0];
  const used = last ? daysAgo(last.date) : 0;
  const daysLeft = Math.max(0, s.lastsDays - used);
  const pct = Math.max(0, Math.min(100, Math.round((daysLeft / s.lastsDays) * 100)));
  return { last, pct, daysLeft, low: pct <= s.remindAt, runsOut: addDays(last?.date ?? seedDay('2025-12-09'), s.lastsDays) };
}

/** Average gap between buys, or null with fewer than two. */
export function learnedPace(buys: Purchase[]): number | null {
  if (buys.length < 2) return null;
  const gaps = buys.slice(0, -1).map((b, i) => daysBetween(buys[i + 1].date, b.date)).filter((g) => g > 0);
  return gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
}

export const leftLine = (s: Supply) => {
  const { daysLeft } = level(s);
  return daysLeft > 0 ? `About ${span(daysLeft)}` : 'Ran out';
};

/** 'Bought 28 Nov. ₹180, 1 kg' */
export const buyLine = (s: Supply) => {
  const b = s.buys[0];
  if (!b) return 'Not bought yet';
  return `Bought ${fmtShort(b.date)}. ${rupees(b.price)}${b.size ? `, ${b.size}` : ''}`;
};

type SuppliesData = { items: Supply[]; trips: Trip[] };
type SuppliesActions = {
  add: (s: Omit<Supply, 'id' | 'reminder'>) => string;
  update: (id: string, p: Partial<Supply>) => void;
  /** Log a new buy. Learns the pace and clears the Remind nag. */
  logBuy: (id: string, b: Omit<Purchase, 'id'>) => void;
  /** Turn the Remind nag on (ping daily at 6 pm, plus an Inbox item with the last price) or off. */
  remind: (id: string) => Promise<void>;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    supplies: SuppliesData;
  }
}

const buy = (date: string, price: number, size = '', store = ''): Purchase => ({ id: uid(), date: seedDay(date), price, size, store });
const item = (name: string, kind: Kind, lastsDays: number, buys: Purchase[], reminder = false): Supply => ({
  id: name.toLowerCase().replace(/[^a-z]+/g, '-'), name, kind, seg: kindSeg(kind), buys, lastsDays, remindAt: 25, reminder,
});

const seedItems = (): Supply[] => [
  item('Toor dal', 'Other', 14, [buy('2025-11-28', 180, '1 kg', 'Lulu')]),
  item('Tea', 'Other', 25.5, [buy('2025-11-20', 280, '500 g', 'Lulu')]),
  item('Atta', 'Other', 21, [buy('2025-11-28', 320, '5 kg', 'Lulu')]),
  item('Basmati rice', 'Other', 45, [buy('2025-11-15', 650, '5 kg', 'Lulu')]),
  item('Body deo', 'Deo', 34, [buy('2025-11-10', 299, '', 'Nykaa')]),
  item('Oud perfume', 'Perfume', 140, [buy('2025-09-02', 3200, '100 ml', 'Mall store')]),
  item('Roll-on', 'Deo', 112, [buy('2025-10-18', 249, '', 'Nykaa')]),
  item('Gym deo', 'Deo', 104, [buy('2025-11-25', 199, '', 'Nykaa')]),
  item('Agarbatti', 'Pooja', 22, [buy('2025-11-20', 120, '', 'Pooja store, Karama')], true),
  item('Kesar', 'Pooja', 82, [buy('2025-10-02', 450, '1 g', 'Pooja store, Karama'), buy('2025-06-28', 420, '1 g', 'Pooja store, Karama'), buy('2025-03-03', 400, '1 g', 'Online')]),
  item('Ghee for diya', 'Pooja', 68, [buy('2025-11-01', 650, '1 L', 'Pooja store, Karama')]),
  item('Sindoor', 'Pooja', 237, [buy('2025-08-14', 60, '', 'Pooja store, Karama')]),
];

/** A fresh install: nothing tracked. */
export const empty = (): SuppliesData => ({ items: [], trips: [] });

/** Sample groceries, perfumes and pooja items from the Supplies artboards. */
export const seed = (): SuppliesData => ({
  items: seedItems(),
  trips: [{ id: 't1', store: 'Lulu', date: seedDay('2025-12-06'), items: 18, total: 2340 }],
});

export const useSupplies = persisted('supplies', {
  version: 2,
  empty,
  seed,
  // The v1 seed made up purchase ids at random.
  migrations: { 2: dropSeedStep(seed, empty, ['id']) },
  actions: (set, get): SuppliesActions => ({
    add: (s) => {
      const id = uid();
      set((st) => ({ items: [...st.items, { ...s, id, reminder: false }] }));
      return id;
    },
    update: (id, p) => set((st) => ({ items: st.items.map((s) => (s.id === id ? { ...s, ...p } : s)) })),
    logBuy: (id, b) => {
      const s = get().items.find((x) => x.id === id);
      if (!s) return;
      cancel(s.remindId);
      cancel(s.autoId);
      const buys = [{ ...b, id: uid() }, ...s.buys].sort((a, z) => (a.date < z.date ? 1 : -1));
      const pace = learnedPace(buys);
      const next: Supply = { ...s, buys, lastsDays: pace ? Math.round(pace) : s.lastsDays, reminder: false, remindId: null, autoId: null };
      set((st) => ({ items: st.items.map((x) => (x.id === id ? next : x)) }));
      scheduleLow(next).then((autoId) => get().update(id, { autoId }));
    },
    remind: async (id) => {
      const s = get().items.find((x) => x.id === id);
      if (!s) return;
      if (s.reminder) {
        await cancel(s.remindId);
        get().update(id, { reminder: false, remindId: null });
        return;
      }
      const last = s.buys[0];
      const title = `Refill radar: ${s.name}`;
      const body = `${leftLine(s)} left. ${last ? `Bought ${fmtShort(last.date)} for ${group(last.price)}.` : ''}`.trim();
      get().update(id, { reminder: true });
      useInbox.getState().push({ kind: 'refill', title, body, when: 'now', to: 'SupplyItem' });
      const remindId = await scheduleDaily('refill', title, body, '6:00 pm', 'SupplyItem');
      get().update(id, { remindId });
    },
  }),
});

/** One ping on the day the item reaches its remind level. */
export function scheduleLow(s: Supply) {
  const last = s.buys[0];
  if (!last) return Promise.resolve(null);
  const day = addDays(last.date, s.lastsDays * (1 - s.remindAt / 100));
  return scheduleOn('refill', `Refill radar: ${s.name}`, `${s.remindAt}% left. Last time ${group(last.price)}${last.store ? ` at ${last.store}` : ''}.`, day, 'SupplyItem');
}

export function useSupply(id: string | undefined) {
  return useSupplies((st) => st.items.find((s) => s.id === id) ?? [...st.items].sort((a, b) => level(a).pct - level(b).pct)[0]);
}
