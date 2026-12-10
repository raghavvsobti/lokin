import { dropSeedStep, persisted, uid } from '@/lib/store';
import { daysInMonth, fromIso, iso } from './dates';
import { tithiOfDay, tithiOfEvening } from './lunar';

export type EventKind = 'Plan' | 'Flight' | 'Day off';
export type Repeat = 'Never' | 'Every day' | 'Every week' | 'Every month' | 'Every year';

export type CalEvent = {
  id: string;
  kind: EventKind;
  title: string;
  /** 'YYYY-MM-DD' */
  date: string;
  /** Minutes after midnight, or null for all day. */
  time: number | null;
  repeat: Repeat;
  remind: string;
  attach: 'None' | 'Ticket';
  notifId?: string | null;
};

export type Have = 'Fruit' | 'Water' | 'No water';

export type FastBasis =
  | { type: 'tithi'; tithis: number[]; at: 'sunrise' | 'evening' }
  | { type: 'weekday'; day: number }
  | { type: 'date'; date: string };

export type FastRule = {
  id: string;
  name: string;
  basis: FastBasis;
  /** Shown on the Repeats row, e.g. 'Every Ekadashi'. */
  repeats: string;
  have: Have;
  /** Own food rule that replaces the one from `have`, e.g. 'One meal after moonrise'. */
  meal?: string;
  remind: 'The evening before' | 'None';
  /** Computed dates wait for the user to confirm them. */
  needsConfirm: boolean;
  /** Final dates the user confirmed. */
  confirmed: string[];
  /** Computed date -> date the user moved it to. */
  moved: Record<string, string>;
  notifIds: Record<string, string>;
};

/** A medicine you take with food or water, flagged on fasting days. */
export type FoodMed = { name: string; when: string };

export const HAVE_LABEL: Record<Have, string> = { Fruit: 'Fruit and water', Water: 'Water only', 'No water': 'No food or water' };

export function fastSub(r: FastRule) {
  return r.meal ?? HAVE_LABEL[r.have];
}

/** Dates (computed) a rule falls on inside a month, before any user move. */
function rawDatesInMonth(r: FastRule, y: number, m: number): string[] {
  const b = r.basis;
  if (b.type === 'date') {
    const d = fromIso(b.date);
    return d.getFullYear() === y && d.getMonth() === m ? [b.date] : [];
  }
  const out: string[] = [];
  const n = daysInMonth(y, m);
  for (let d = 1; d <= n; d++) {
    if (b.type === 'weekday') {
      if (new Date(y, m, d).getDay() === b.day) out.push(iso(new Date(y, m, d)));
    } else {
      const t = b.at === 'evening' ? tithiOfEvening(y, m, d) : tithiOfDay(y, m, d);
      const prev = b.at === 'evening' ? tithiOfEvening(y, m, d - 1) : tithiOfDay(y, m, d - 1);
      // A tithi can span two sunrises: keep only its first day.
      if (b.tithis.includes(t) && prev !== t) out.push(iso(new Date(y, m, d)));
    }
  }
  return out;
}

export type FastDay = { rule: FastRule; raw: string; date: string; confirmed: boolean };

/** Fast days in a month after the user's moves. */
export function fastDaysInMonth(r: FastRule, y: number, m: number): FastDay[] {
  const raws = [-1, 0, 1].flatMap((k) => {
    const d = new Date(y, m + k, 1);
    return rawDatesInMonth(r, d.getFullYear(), d.getMonth());
  });
  return raws
    .map((raw) => {
      const date = r.moved[raw] ?? raw;
      return { rule: r, raw, date, confirmed: !r.needsConfirm || r.confirmed.includes(date) };
    })
    .filter((f) => {
      const d = fromIso(f.date);
      return d.getFullYear() === y && d.getMonth() === m;
    });
}

/** Next fast day of a rule from a date on (looks 13 months ahead). */
export function nextFastDay(r: FastRule, from: string): FastDay | null {
  const start = fromIso(from);
  for (let k = 0; k < 13; k++) {
    const d = new Date(start.getFullYear(), start.getMonth() + k, 1);
    const hit = fastDaysInMonth(r, d.getFullYear(), d.getMonth()).find((f) => f.date >= from);
    if (hit) return hit;
  }
  return null;
}

/** Occurrences of an event inside a month, as 'YYYY-MM-DD'. */
export function eventDaysInMonth(e: CalEvent, y: number, m: number): string[] {
  const start = fromIso(e.date);
  const n = daysInMonth(y, m);
  const out: string[] = [];
  for (let d = 1; d <= n; d++) {
    const day = new Date(y, m, d);
    if (day < start) continue;
    const same = iso(day) === e.date;
    const ok =
      same ||
      (e.repeat === 'Every day') ||
      (e.repeat === 'Every week' && day.getDay() === start.getDay()) ||
      (e.repeat === 'Every month' && d === start.getDate()) ||
      (e.repeat === 'Every year' && d === start.getDate() && m === start.getMonth());
    if (ok) out.push(iso(day));
  }
  return out;
}

type CalendarData = {
  events: CalEvent[];
  fasts: FastRule[];
  meds: FoodMed[];
};
type CalendarActions = {
  addEvent: (e: Omit<CalEvent, 'id'>) => string;
  addFast: (f: Omit<FastRule, 'id' | 'confirmed' | 'moved' | 'notifIds'>) => string;
  updateFast: (id: string, p: Partial<FastRule>) => void;
  confirmFast: (id: string, date: string) => void;
  moveFast: (id: string, raw: string, to: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    calendar: CalendarData;
  }
}

/** A fresh install: no events, no fasts. */
export const empty = (): CalendarData => ({ events: [], fasts: [], meds: [] });

/** Sample events, fasts and food medicine from the Calendar artboards. */
export const seed = (): CalendarData => {
  const year = new Date().getFullYear();
  return {
    events: [
      { id: 'flight-mumbai', kind: 'Flight', title: 'Flight to Mumbai', date: `${year}-12-14`, time: 7 * 60 + 20, repeat: 'Never', remind: 'Evening before', attach: 'Ticket' },
      { id: 'office-holiday', kind: 'Day off', title: 'Office holiday', date: `${year}-12-25`, time: null, repeat: 'Never', remind: 'None', attach: 'None' },
    ],
    fasts: [
      { id: 'ekadashi', name: 'Ekadashi', basis: { type: 'tithi', tithis: [11, 26], at: 'sunrise' }, repeats: 'Every Ekadashi', have: 'Fruit', remind: 'The evening before', needsConfirm: true, confirmed: [], moved: {}, notifIds: {} },
      { id: 'purnima', name: 'Purnima', basis: { type: 'tithi', tithis: [15], at: 'evening' }, repeats: 'Every Purnima', have: 'Fruit', meal: 'One meal after moonrise', remind: 'The evening before', needsConfirm: false, confirmed: [], moved: {}, notifIds: {} },
    ],
    meds: [{ name: 'Vitamin D', when: 'after dinner' }],
  };
};

export const useCalendar = persisted('calendar', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): CalendarActions => ({
    addEvent: (e) => {
      const id = uid();
      set((s) => ({ events: [...s.events, { ...e, id }] }));
      return id;
    },
    addFast: (f) => {
      const id = uid();
      set((s) => ({ fasts: [...s.fasts, { ...f, id, confirmed: [], moved: {}, notifIds: {} }] }));
      return id;
    },
    updateFast: (id, p) => set((s) => ({ fasts: s.fasts.map((f) => (f.id === id ? { ...f, ...p } : f)) })),
    confirmFast: (id, date) =>
      set((s) => ({ fasts: s.fasts.map((f) => (f.id === id && !f.confirmed.includes(date) ? { ...f, confirmed: [...f.confirmed, date] } : f)) })),
    moveFast: (id, raw, to) =>
      set((s) => ({
        fasts: s.fasts.map((f) => {
          if (f.id !== id) return f;
          const old = f.moved[raw] ?? raw;
          return { ...f, moved: { ...f.moved, [raw]: to }, confirmed: [...f.confirmed.filter((d) => d !== old), to] };
        }),
      })),
  }),
});
