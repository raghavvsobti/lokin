import type { Money } from '@/lib/format';
import type { Id } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, remove, touch, unremove, type BaseRecord, type New } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, dayKey, type Day, type Min, type Ms } from '@/lib/time';
import { dropV1Seed, migrateV3 } from './legacy';
import { pingDayFor } from './logic';

export const FOR = ['Home', 'Car', 'Gadget'] as const;
export type For = (typeof FOR)[number];
export const KINDS = ['puc', 'insurance', 'service', 'other'] as const;
export type ChoreKind = (typeof KINDS)[number];
export const KIND_LABEL: Record<ChoreKind, string> = { puc: 'PUC', insurance: 'Insurance', service: 'Service', other: 'Other' };

/** A repeating grown-up chore: PUC, car service, AC cleaning. */
export type Chore = BaseRecord & {
  name: string;
  for: For;
  /** For Car chores. The Car check screen finds PUC, insurance and service by this, not by name. */
  kind: ChoreKind;
  gadgetId?: Id;
  everyMonths: number;
  lastDone?: Day;
  /** When it was never done: the first due day. */
  firstDue?: Day;
  /** Days before it is due to ping. 0 is the day itself. */
  remindDays: number;
  /** Time of day of the ping. */
  remindMin: Min;
  /** The day the ping rings, worked out on save so it never lands in the past. */
  pingDay?: Day;
  note?: string;
  bill?: MediaRef;
};

export type ChoreLog = BaseRecord & {
  choreId: Id; doneOn: Day; price?: Money; note?: string;
  /** What the chore said before this Done, so Undo can put it back. */
  prevLastDone?: Day; prevFirstDue?: Day;
};
export type Warranty = BaseRecord & { name: string; until: Day; note?: string; gadgetId?: Id };

type HomeData = { chores: Chore[]; logs: ChoreLog[]; warranties: Warranty[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    home: HomeData;
  }
}

export type ChoreInput = Omit<Chore, keyof BaseRecord | 'pingDay'>;

type Actions = {
  add: (c: ChoreInput) => Id;
  update: (id: Id, c: Partial<ChoreInput>) => void;
  /** Mark a chore done on a day: sets `lastDone`, moves the ping and writes a log entry. Returns the log id. */
  markDone: (id: Id, day: Day) => Id | null;
  /** Undo one Done: the chore gets its old days back and the log entry goes. */
  undoDone: (logId: Id) => void;
  remove: (id: Id) => void;
  restore: (id: Id) => void;
  addWarranty: (w: New<Warranty>) => Id;
  removeWarranty: (id: Id) => void;
};

/** A fresh install: no chores, no warranties. */
export const empty = (): HomeData => ({ chores: [], logs: [], warranties: [] });

/** The sample chores and warranty from the Adulting artboards, dated relative to `at`. */
export const seed = (at: Ms): HomeData => {
  const t = dayKey(at);
  const chore = (slug: string, c: Omit<ChoreInput, 'remindMin' | 'kind' | 'remindDays'> & { kind?: ChoreKind }): Chore => {
    const base: Chore = { id: `seed:home:${slug}`, createdAt: at, updatedAt: at, deletedAt: null, kind: 'other', remindDays: 14, remindMin: 540, ...c };
    return { ...base, pingDay: pingDayFor(base, at) ?? undefined };
  };
  return {
    chores: [
      chore('puc', { name: 'Car PUC', for: 'Car', kind: 'puc', everyMonths: 12, lastDone: addDays(t, -347), note: 'Renew at any test centre' }),
      chore('service', { name: 'Car service', for: 'Car', kind: 'service', everyMonths: 6, lastDone: addDays(t, -147) }),
      chore('ac', { name: 'AC cleaning', for: 'Home', everyMonths: 4, lastDone: addDays(t, -29) }),
    ],
    logs: [],
    warranties: [{ id: 'seed:home:wm', createdAt: at, updatedAt: at, deletedAt: null, name: 'Washing machine', until: addDays(t, 873) }],
  };
};

const withPing = (c: Chore): Chore => ({ ...c, pingDay: pingDayFor(c) ?? undefined });

export const useHome = persisted('home', {
  version: 3,
  empty,
  seed,
  migrations: {
    2: (old) => dropV1Seed(old as never) as never,
    3: (old, ctx) => migrateV3(old as never, ctx.now) as never,
  },
  media: (d) => d.chores.flatMap((c) => (c.bill ? [c.bill] : [])),
  actions: (set, get): Actions => ({
    add: (c) => {
      const rec = withPing(create<Chore>(c));
      set((s) => ({ chores: [...s.chores, rec] }));
      return rec.id;
    },
    update: (id, c) => set((s) => ({ chores: s.chores.map((x) => (x.id === id ? withPing(touch(x, c)) : x)) })),
    markDone: (id, day) => {
      const c = get().chores.find((x) => x.id === id && x.deletedAt === null);
      if (!c) return null;
      const log = create<ChoreLog>({ choreId: id, doneOn: day, ...(c.lastDone ? { prevLastDone: c.lastDone } : {}), ...(c.firstDue ? { prevFirstDue: c.firstDue } : {}) });
      set((s) => ({
        chores: s.chores.map((x) => (x.id === id ? withPing(touch(x, { lastDone: day, firstDue: undefined })) : x)),
        logs: [...s.logs, log],
      }));
      return log.id;
    },
    undoDone: (logId) => {
      const log = get().logs.find((l) => l.id === logId && l.deletedAt === null);
      if (!log) return;
      set((s) => ({
        chores: s.chores.map((x) => (x.id === log.choreId ? withPing(touch(x, { lastDone: log.prevLastDone, firstDue: log.prevFirstDue })) : x)),
        logs: s.logs.map((l) => (l.id === logId ? remove(l) : l)),
      }));
    },
    remove: (id) => set((s) => ({ chores: s.chores.map((x) => (x.id === id ? remove(x) : x)) })),
    restore: (id) => set((s) => ({ chores: s.chores.map((x) => (x.id === id ? withPing(unremove(x)) : x)) })),
    addWarranty: (w) => {
      const rec = create<Warranty>(w);
      set((s) => ({ warranties: [...s.warranties, rec] }));
      return rec.id;
    },
    removeWarranty: (id) => set((s) => ({ warranties: s.warranties.map((x) => (x.id === id ? remove(x) : x)) })),
  }),
});

/** One live chore, or undefined. */
export function useChore(id: string | undefined): Chore | undefined {
  return useHome((s) => s.chores.find((c) => c.id === id && c.deletedAt === null));
}

