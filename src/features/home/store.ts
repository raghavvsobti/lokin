import { addDays, addMonths, daysFromNow, fmtMonth, seedDay, type ISODay } from './dates';
import { cancel, scheduleOn, type FileRef } from './device';
import { persisted, uid } from '@/lib/store';

export const FOR = ['Home', 'Car', 'Gadget'] as const;
export type For = (typeof FOR)[number];

/** A repeating grown-up chore: PUC, car service, AC cleaning. */
export type Chore = {
  id: string;
  name: string;
  for: For;
  everyMonths: number;
  lastDone: ISODay;
  /** Days before the due day to ping. */
  remindDays: number;
  note?: string;
  bill?: FileRef;
  remindId?: string | null;
};

export type Warranty = { id: string; name: string; until: ISODay; note: string };

export const nextDue = (c: Chore) => addMonths(c.lastDone, c.everyMonths);

export const everyLine = (n: number) => (n === 1 ? 'Every month' : n === 12 ? 'Every year' : `Every ${n} months`);

/** '18 days' when within a month, else the month name. Bold when close. */
export function dueLabel(day: ISODay): { text: string; soon: boolean } {
  const d = daysFromNow(day);
  if (d < 0) return { text: 'Overdue', soon: true };
  if (d === 0) return { text: 'Today', soon: true };
  if (d <= 30) return { text: d === 1 ? '1 day' : `${d} days`, soon: true };
  return { text: fmtMonth(day), soon: false };
}

type State = {
  chores: Chore[];
  warranties: Warranty[];
  save: (c: Omit<Chore, 'id' | 'remindId'>, id?: string) => Promise<string>;
  /** Mark a chore done on a day, e.g. when the car log has a full service. */
  markDone: (name: string, day: ISODay) => void;
  remove: (id: string) => void;
};

const seed = (): Chore[] => [
  { id: 'puc', name: 'Car PUC', for: 'Car', everyMonths: 12, lastDone: seedDay('2024-12-27'), remindDays: 14, note: 'Renew at any test centre' },
  { id: 'service', name: 'Car service', for: 'Car', everyMonths: 6, lastDone: seedDay('2025-07-15'), remindDays: 14 },
  { id: 'ac', name: 'AC cleaning', for: 'Home', everyMonths: 4, lastDone: seedDay('2025-11-10'), remindDays: 14 },
];

async function ping(c: Chore) {
  return scheduleOn('refill', `${c.name} is due`, `${everyLine(c.everyMonths)}. Due ${fmtMonth(nextDue(c))}.`, addDays(nextDue(c), -c.remindDays), 'Home');
}

export const useHome = persisted<State>('home', (set, get) => ({
  chores: seed(),
  warranties: [{ id: 'wm', name: 'Washing machine', until: seedDay('2028-04-30'), note: 'Bill in your vault' }],
  save: async (c, id) => {
    const old = get().chores.find((x) => x.id === id);
    if (old) await cancel(old.remindId);
    const cid = old?.id ?? uid();
    const next: Chore = { ...c, id: cid, remindId: null };
    set((s) => ({ chores: old ? s.chores.map((x) => (x.id === cid ? next : x)) : [...s.chores, next] }));
    const remindId = await ping(next);
    set((s) => ({ chores: s.chores.map((x) => (x.id === cid ? { ...x, remindId } : x)) }));
    return cid;
  },
  markDone: (name, day) => {
    const c = get().chores.find((x) => x.name === name);
    if (c && day > c.lastDone) get().save({ ...c, lastDone: day }, c.id);
  },
  remove: (id) => {
    cancel(get().chores.find((x) => x.id === id)?.remindId);
    set((s) => ({ chores: s.chores.filter((x) => x.id !== id) }));
  },
}));
