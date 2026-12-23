import { seedId, type Id } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { persisted, type Full } from '@/lib/store';
import { addDays, dayKey, now as clockNow, type Day, type Min, type Ms } from '@/lib/time';

export type EventKind = 'Plan' | 'Flight' | 'Day off';
export const REPEATS = ['Never', 'Every day', 'Every week', 'Every month', 'Every year'] as const;
export type Repeat = (typeof REPEATS)[number];
export const REMINDS = ['None', 'At the time', '1 hour before', 'Evening before', 'Morning of'] as const;
export type Remind = (typeof REMINDS)[number];

/** A plan, flight or day off. Repeating events are one record with `exdates` for the days left out. */
export type CalEvent = BaseRecord & {
  kind: EventKind;
  title: string;
  /** First day, in `tz` or the phone zone when `tz` is null. */
  date: Day;
  /** Minutes after local midnight, or null for all day. */
  time: Min | null;
  /** IANA zone the time was set in (flights). Null means floating: it follows the phone. */
  tz: string | null;
  repeat: Repeat;
  /** Days removed from a repeating series. */
  exdates: Day[];
  remind: Remind;
  /** The vault document attached to a flight. */
  vaultDocId: string | null;
  note?: string;
};

export type Have = 'Fruit' | 'Water' | 'No water';
export const HAVES: readonly Have[] = ['Fruit', 'Water', 'No water'];

export type FastBasis =
  | { type: 'tithi'; tithis: number[]; at: 'sunrise' | 'evening' }
  /** `day` 0 is Monday (D36). */
  | { type: 'weekday'; day: number }
  | { type: 'date'; date: Day };

export type FastRule = BaseRecord & {
  name: string;
  basis: FastBasis;
  have: Have;
  /** Own food rule that replaces the one from `have`, e.g. 'One meal after moonrise'. */
  meal?: string;
  /** Ping the evening before each of the next three fast days. */
  remind: boolean;
};

/** One fast date the user touched. Computed dates nobody touched have no record. */
export type FastDate = BaseRecord & { ruleId: Id; computed: Day; date: Day; confirmedAt: Ms | null };

export type CalendarData = { events: CalEvent[]; fasts: FastRule[]; fastDates: FastDate[]; /** Holiday lists turned off on Calendar. */ hideHolidays?: ('uae' | 'india')[] };

export type EventInput = Partial<Pick<CalEvent, 'tz' | 'exdates' | 'remind' | 'vaultDocId' | 'note' | 'repeat' | 'time'>> & Pick<CalEvent, 'kind' | 'title' | 'date'>;
export type FastInput = Pick<FastRule, 'name' | 'basis'> & Partial<Pick<FastRule, 'have' | 'meal' | 'remind'>>;

export const MAX_EXDATES = 500;

type CalendarActions = {
  /** Show or hide one holiday list on Calendar. */
  showHolidays: (kind: 'uae' | 'india', on: boolean) => void;
  addEvent: (e: EventInput) => Id;
  updateEvent: (id: Id, patch: Partial<Omit<CalEvent, keyof BaseRecord>>) => void;
  /** Soft delete. Pings stop at the next reconcile. */
  deleteEvent: (id: Id) => void;
  restoreEvent: (id: Id) => void;
  /** Leave one day out of a repeating event. */
  skipDay: (id: Id, day: Day) => void;
  unskipDay: (id: Id, day: Day) => void;
  addFast: (f: FastInput) => Id;
  updateFast: (id: Id, patch: Partial<Omit<FastRule, keyof BaseRecord>>) => void;
  deleteFast: (id: Id) => void;
  restoreFast: (id: Id) => void;
  /** The user says this date is right. `date` is the final day, `raw` the computed one. */
  confirmFast: (ruleId: Id, raw: Day, date?: Day) => void;
  /** The user moved a computed date. It counts as confirmed. */
  moveFast: (ruleId: Id, raw: Day, to: Day) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    calendar: CalendarData;
  }
}

/** A fresh install: no events, no fasts. */
export const empty = (): Full<CalendarData> => ({ events: [], fasts: [], fastDates: [], hideHolidays: [] });

export const EKADASHI: FastBasis = { type: 'tithi', tithis: [11, 26], at: 'sunrise' };
export const PURNIMA: FastBasis = { type: 'tithi', tithis: [15], at: 'evening' };
export const AMAVASYA: FastBasis = { type: 'tithi', tithis: [30], at: 'sunrise' };

/** Sample events and fasts from the Calendar artboards, with dates relative to `at`. */
export const seed = (at: Ms = clockNow()): CalendarData => {
  const today = dayKey(at);
  const ev = (slug: string, d: Omit<CalEvent, keyof BaseRecord>): CalEvent => create<CalEvent>({ ...d, id: seedId('calendar', slug) }, at);
  const fast = (slug: string, d: Omit<FastRule, keyof BaseRecord>): FastRule => create<FastRule>({ ...d, id: seedId('calendar', slug) }, at);
  return {
    hideHolidays: [],
    events: [
      ev('flight-mumbai', { kind: 'Flight', title: 'Flight to Mumbai', date: addDays(today, 4), time: 440, tz: 'Asia/Kolkata', repeat: 'Never', exdates: [], remind: 'Evening before', vaultDocId: seedId('vault', 'ticket') }),
      ev('office-holiday', { kind: 'Day off', title: 'Office holiday', date: addDays(today, 15), time: null, tz: null, repeat: 'Never', exdates: [], remind: 'None', vaultDocId: null }),
    ],
    fasts: [
      fast('ekadashi', { name: 'Ekadashi', basis: EKADASHI, have: 'Fruit', remind: true }),
      fast('purnima', { name: 'Purnima', basis: PURNIMA, have: 'Fruit', meal: 'One meal after moonrise', remind: true }),
    ],
    fastDates: [],
  };
};

/* ---------- v1 (build apk-141bb7b) ---------- */

type V1Event = { id: string; kind: string; title: string; date: string; time: number | null; repeat: string; remind: string; attach?: string; notifId?: string | null };
type V1Fast = {
  id: string; name: string; basis: FastBasis; repeats?: string; have: Have; meal?: string; remind: string; needsConfirm?: boolean;
  confirmed?: string[]; moved?: Record<string, string>; notifIds?: Record<string, string>;
};
type V1Data = { events: V1Event[]; fasts: V1Fast[]; meds?: unknown[] };

const SAMPLE_EVENTS: Record<string, { title: string; kind: string; time: number | null; tail: string; remind: string; attach: string }> = {
  'flight-mumbai': { title: 'Flight to Mumbai', kind: 'Flight', time: 440, tail: '-12-14', remind: 'Evening before', attach: 'Ticket' },
  'office-holiday': { title: 'Office holiday', kind: 'Day off', time: null, tail: '-12-25', remind: 'None', attach: 'None' },
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** True for a v1 sample event the user never changed (the year in its date depended on the install day). */
export const isV1SampleEvent = (e: V1Event): boolean => {
  const s = SAMPLE_EVENTS[e.id];
  return !!s && e.title === s.title && e.kind === s.kind && e.time === s.time && e.date.endsWith(s.tail) && e.repeat === 'Never' && e.remind === s.remind && (e.attach ?? 'None') === s.attach;
};

/** True for a v1 sample fast the user never confirmed, moved or changed. */
export const isV1SampleFast = (f: V1Fast): boolean => {
  const sample = f.id === 'ekadashi' ? { name: 'Ekadashi', basis: EKADASHI, meal: undefined } : f.id === 'purnima' ? { name: 'Purnima', basis: PURNIMA, meal: 'One meal after moonrise' } : null;
  return !!sample && f.name === sample.name && same(f.basis, sample.basis) && f.have === 'Fruit' && f.meal === sample.meal && f.remind === 'The evening before' && !(f.confirmed ?? []).length && !Object.keys(f.moved ?? {}).length;
};

const asRemind = (r: string): Remind => ((REMINDS as readonly string[]).includes(r) ? (r as Remind) : 'None');
const asRepeat = (r: string): Repeat => ((REPEATS as readonly string[]).includes(r) ? (r as Repeat) : 'Never');
const asKind = (k: string): EventKind => (k === 'Flight' || k === 'Day off' ? k : 'Plan');

/** Turn v1 data into the v2 shape. Keeps every event and fast the user made. Sample rows nobody changed go. */
export function fromV1(old: Partial<V1Data> & Record<string, unknown>, at: Ms): CalendarData {
  const events: CalEvent[] = [];
  for (const e of old.events ?? []) {
    if (!e || typeof e.id !== 'string' || isV1SampleEvent(e)) continue;
    const kind = asKind(e.kind);
    events.push({
      ...create<CalEvent>({
        kind, title: e.title, date: e.date, time: typeof e.time === 'number' ? e.time : null, tz: null,
        repeat: asRepeat(e.repeat), exdates: [], remind: asRemind(e.remind), vaultDocId: null,
      }, at),
      id: e.id,
    });
  }
  const fasts: FastRule[] = [];
  const fastDates: FastDate[] = [];
  for (const f of old.fasts ?? []) {
    if (!f || typeof f.id !== 'string' || isV1SampleFast(f)) continue;
    const basis: FastBasis = f.basis.type === 'weekday' ? { type: 'weekday', day: (f.basis.day + 6) % 7 } : f.basis;
    fasts.push({ ...create<FastRule>({ name: f.name, basis, have: f.have, ...(f.meal ? { meal: f.meal } : {}), remind: f.remind !== 'None' }, at), id: f.id });
    const moved = f.moved ?? {};
    const done = new Set(f.confirmed ?? []);
    const covered = new Set<string>();
    for (const [raw, to] of Object.entries(moved)) {
      fastDates.push(create<FastDate>({ ruleId: f.id, computed: raw, date: to, confirmedAt: done.has(to) ? at : null }, at));
      covered.add(to);
    }
    for (const d of done) if (!covered.has(d)) fastDates.push(create<FastDate>({ ruleId: f.id, computed: d, date: d, confirmedAt: at }, at));
  }
  return { events, fasts, fastDates };
}

const keepRows = <R extends { id?: unknown }>(rows: unknown): R[] => (Array.isArray(rows) ? (rows as R[]) : []).filter((r) => typeof r?.id !== 'string' || !r.id.startsWith('seed:'));

const patchOne = <T extends BaseRecord>(list: T[], id: Id, fn: (r: T) => T): T[] => list.map((r) => (r.id === id ? fn(r) : r));

export const useCalendar = persisted('calendar', {
  version: 2,
  empty,
  seed,
  migrations: {
    2: (old, ctx) => {
      // Rows already in the v2 shape pass through. Sample rows are dropped, the rest are converted.
      const isNew = (r: { createdAt?: unknown }) => typeof r?.createdAt === 'number';
      const events = keepRows<CalEvent>(old.events);
      const fasts = keepRows<FastRule>(old.fasts);
      const converted = fromV1({ events: events.filter((e) => !isNew(e)) as never, fasts: fasts.filter((f) => !isNew(f)) as never }, ctx.now);
      return {
        events: [...events.filter(isNew), ...converted.events],
        fasts: [...fasts.filter(isNew), ...converted.fasts],
        fastDates: [...keepRows<FastDate>(old.fastDates), ...converted.fastDates],
      } as never;
    },
  },
  actions: (set, get): CalendarActions => ({
    showHolidays: (kind, on) => set((s) => ({ hideHolidays: on ? (s.hideHolidays ?? []).filter((k) => k !== kind) : [...new Set([...(s.hideHolidays ?? []), kind])] })),
    addEvent: (e) => {
      const ev = create<CalEvent>({
        kind: e.kind, title: e.title.trim(), date: e.date, time: e.time ?? null, tz: e.tz ?? null, repeat: e.repeat ?? 'Never',
        exdates: e.exdates ?? [], remind: e.remind ?? 'None', vaultDocId: e.vaultDocId ?? null, ...(e.note ? { note: e.note } : {}),
      });
      set((s) => ({ events: [...s.events, ev] }));
      return ev.id;
    },
    updateEvent: (id, patch) => set((s) => ({ events: patchOne(s.events, id, (e) => touch(e, patch)) })),
    deleteEvent: (id) => set((s) => ({ events: patchOne(s.events, id, (e) => remove(e)) })),
    restoreEvent: (id) => set((s) => ({ events: patchOne(s.events, id, (e) => unremove(e)) })),
    skipDay: (id, day) =>
      set((s) => ({ events: patchOne(s.events, id, (e) => (e.exdates.includes(day) || e.exdates.length >= MAX_EXDATES ? e : touch(e, { exdates: [...e.exdates, day] }))) })),
    unskipDay: (id, day) => set((s) => ({ events: patchOne(s.events, id, (e) => touch(e, { exdates: e.exdates.filter((d) => d !== day) })) })),
    addFast: (f) => {
      const rule = create<FastRule>({ name: f.name.trim(), basis: f.basis, have: f.have ?? 'Fruit', ...(f.meal ? { meal: f.meal } : {}), remind: f.remind ?? true });
      set((s) => ({ fasts: [...s.fasts, rule] }));
      return rule.id;
    },
    updateFast: (id, patch) => set((s) => ({ fasts: patchOne(s.fasts, id, (f) => touch(f, patch)) })),
    deleteFast: (id) => set((s) => ({ fasts: patchOne(s.fasts, id, (f) => remove(f)) })),
    restoreFast: (id) => set((s) => ({ fasts: patchOne(s.fasts, id, (f) => unremove(f)) })),
    confirmFast: (ruleId, raw, date) => {
      const at = clockNow();
      set((s) => {
        const mine = s.fastDates.find((d) => d.ruleId === ruleId && d.computed === raw && d.deletedAt === null);
        if (mine) return { fastDates: patchOne(s.fastDates, mine.id, (d) => touch(d, { date: date ?? d.date, confirmedAt: at }, at)) };
        return { fastDates: [...s.fastDates, create<FastDate>({ ruleId, computed: raw, date: date ?? raw, confirmedAt: at }, at)] };
      });
    },
    moveFast: (ruleId, raw, to) => get().confirmFast(ruleId, raw, to),
  }),
});

/** Live events, in the order they were added. */
export const liveEvents = (s: Pick<CalendarData, 'events'>): CalEvent[] => live(s.events);
/** Live fast rules, in the order they were added. */
export const liveFasts = (s: Pick<CalendarData, 'fasts'>): FastRule[] => live(s.fasts);

/** Days of an event inside one month, for readers that count months from 0 (Today). */
export { eventDaysInMonth } from './occur';
