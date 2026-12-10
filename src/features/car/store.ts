import { addDays, addMonths, daysAgo, daysBetween, daysFromNow, fmtMonYear, fmtShort, group, rupees, seedDay, span, today, type ISODay } from '@/features/home/dates';
import { cancel, scheduleOn, type FileRef } from '@/features/home/device';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export const PARTS = ['Engine oil', 'Oil filter', 'Wipers', 'Tyres', 'Battery', 'Brake pads', 'AC filter'] as const;
export type Part = (typeof PARTS)[number];
export const JOBS = [...PARTS, 'Full service', 'Wash'] as const;
export type Job = (typeof JOBS)[number];

/** How often each part is changed. Due by km or date, whichever comes first. */
export const SPEC: Record<Part, { km?: number; months?: number; extra?: [string, string]; short: string }> = {
  'Engine oil': { km: 6000, months: 6, extra: ['Oil grade', '5W-30'], short: 'Oil' },
  'Oil filter': { km: 12000, months: 12, short: 'Oil filter' },
  Wipers: { months: 12, short: 'Wipers' },
  Tyres: { km: 40000, short: 'Tyres' },
  Battery: { months: 36, short: 'Battery' },
  'Brake pads': { km: 25000, short: 'Brake pads' },
  'AC filter': { months: 12, short: 'AC filter' },
};

export const isPart = (j: string): j is Part => (PARTS as readonly string[]).includes(j);

export type Visit = {
  id: string;
  date: ISODay;
  /** Only the month is known. */
  approx?: boolean;
  km: number;
  garage: string;
  bill?: FileRef;
  jobs: { job: Job; price: number; note?: string }[];
};

export const visitTotal = (v: Visit) => v.jobs.reduce((a, j) => a + j.price, 0);

type CarData = {
  model: string;
  odo: number;
  visits: Visit[];
  reminders: Partial<Record<Part, string | true>>;
};
type CarActions = {
  setOdo: (km: number) => void;
  log: (v: Omit<Visit, 'id'>) => void;
  setBill: (visitId: string, bill: FileRef) => void;
  toggleRemind: (p: Part) => Promise<void>;
};
type State = CarData & CarActions;

declare module '@/lib/store' {
  interface StoreDataMap {
    car: CarData;
  }
}

const v = (date: string, km: number, garage: string, jobs: Visit['jobs'], approx?: boolean, bill?: FileRef): Visit => ({ id: uid(), date: seedDay(date), km, garage, jobs, approx, bill });
const LOCAL = 'Local garage';
const MARUTI = 'Maruti service centre';

const seedVisits = (): Visit[] => [
  v('2025-08-14', 37180, LOCAL, [{ job: 'Brake pads', price: 2100 }], true),
  v('2025-06-20', 37100, LOCAL, [{ job: 'AC filter', price: 650 }], true),
  v('2025-06-12', 37000, MARUTI, [{ job: 'Full service', price: 4700 }, { job: 'Engine oil', price: 2450 }, { job: 'Oil filter', price: 650 }], false, { uri: '', name: 'Maruti bill', pages: 1 }),
  v('2025-02-03', 33600, LOCAL, [{ job: 'Wipers', price: 900 }]),
  v('2024-12-10', 31200, MARUTI, [{ job: 'Full service', price: 4300 }, { job: 'Engine oil', price: 2300 }, { job: 'Oil filter', price: 600 }]),
  v('2024-06-04', 25400, LOCAL, [{ job: 'Engine oil', price: 2200 }, { job: 'Oil filter', price: 550 }]),
  v('2024-03-10', 24900, LOCAL, [{ job: 'Battery', price: 5600 }], true),
  v('2023-11-15', 24180, LOCAL, [{ job: 'Tyres', price: 18400, note: 'for 4' }], true),
];

const byDate = (a: Visit, b: Visit) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.km - a.km);

/** A fresh install: no car. */
export const empty = (): CarData => ({ model: '', odo: 0, visits: [], reminders: {} });

/** The sample Swift and its service history from the Car artboards. */
export const seed = (): CarData => ({ model: 'Swift', odo: 42180, visits: seedVisits(), reminders: {} });

export const useCar = persisted('car', {
  version: 2,
  empty,
  seed,
  // The v1 seed made up its visit ids at random, so seed visits match on content alone.
  migrations: { 2: dropSeedStep(seed, empty, ['id']) },
  actions: (set, get): CarActions => ({
    setOdo: (km) => set({ odo: km }),
    log: (x) => set((s) => ({ visits: [{ ...x, id: uid() }, ...s.visits].sort(byDate), odo: Math.max(s.odo, x.km) })),
    setBill: (id, bill) => set((s) => ({ visits: s.visits.map((x) => (x.id === id ? { ...x, bill } : x)) })),
    toggleRemind: async (p) => {
      const cur = get().reminders[p];
      if (cur) {
        await cancel(typeof cur === 'string' ? cur : null);
        const { [p]: _, ...rest } = get().reminders;
        set({ reminders: rest });
        return;
      }
      set({ reminders: { ...get().reminders, [p]: true } });
      const st = status(get(), p);
      const id = await scheduleOn('refill', `${p} due`, st.dueLine, addDays(st.dueBy, -7), 'CarCheck');
      if (get().reminders[p]) set({ reminders: { ...get().reminders, [p]: id ?? true } });
    },
  }),
});

type Car = Pick<State, 'odo' | 'visits'>;

/** Last time a job was done, with the visit it was in. */
export function lastJob(car: Car, job: Job) {
  for (const x of [...car.visits].sort(byDate)) {
    const j = x.jobs.find((y) => y.job === job);
    if (j) return { visit: x, job: j };
  }
  return null;
}

/** Km driven per day, from the oldest visit to now. */
export function pace(car: Car) {
  const old = [...car.visits].sort(byDate).pop();
  if (!old) return 40;
  const d = daysAgo(old.date);
  return d > 30 ? Math.max(1, (car.odo - old.km) / d) : 40;
}

export type PartStatus = ReturnType<typeof status>;

export function status(car: Car, p: Part) {
  const spec = SPEC[p];
  const last = lastJob(car, p);
  const fromKm = last?.visit.km ?? car.odo;
  const fromDay = last?.visit.date ?? today();
  const kmLeft = spec.km ? fromKm + spec.km - car.odo : undefined;
  const kmPct = spec.km ? (car.odo - fromKm) / spec.km : 0;
  const dueDay = spec.months ? addMonths(fromDay, spec.months) : undefined;
  const daysLeft = dueDay ? daysFromNow(dueDay) : undefined;
  const datePct = dueDay ? daysAgo(fromDay) / Math.max(1, daysBetween(fromDay, dueDay)) : 0;
  const pct = Math.round(Math.max(0, Math.min(1, spec.km ? kmPct : datePct)) * 100);
  const urgency = Math.max(kmPct, datePct);
  const overdue = (kmLeft != null && kmLeft <= 0) || (daysLeft != null && daysLeft <= 0);

  const kmTxt = kmLeft != null ? `${group(Math.max(0, kmLeft))} km` : '';
  const dayTxt = daysLeft != null ? span(Math.max(0, daysLeft)) : '';
  const left = !last ? 'Not logged' : overdue ? 'Overdue' : `${spec.km ? kmTxt : dayTxt} left`;
  const dueLine = !last
    ? 'Log the last change and lokin works out the next one'
    : overdue
      ? 'Overdue. Get it done soon'
      : kmTxt && dayTxt
        ? `Due in ${kmTxt} or ${dayTxt}, whichever comes first`
        : `Due in ${kmTxt || dayTxt}`;
  const byKmDay = kmLeft != null ? addDays(today(), Math.max(0, kmLeft) / pace(car)) : undefined;
  const dueBy = [dueDay, byKmDay].filter((x): x is string => !!x).sort()[0] ?? today();

  let done = '';
  if (last) {
    const { visit, job } = last;
    done = `Done ${visit.approx ? fmtMonYear(visit.date) : fmtShort(visit.date)}. ${rupees(job.price)}${job.note ? ` ${job.note}` : ''}${spec.km && spec.months ? ` at ${group(visit.km)} km` : ''}`;
  }
  return { part: p, spec, last, kmLeft, daysLeft, dueDay, dueKm: spec.km ? fromKm + spec.km : undefined, pct, urgency, due: !!last && urgency >= 0.8, overdue, left, dueLine, dueBy, done };
}

export function allStatus(car: Car) {
  return PARTS.map((p) => status(car, p));
}

export const every = (p: Part) => {
  const s = SPEC[p];
  const km = s.km ? `${group(s.km)} km` : '';
  const mo = s.months ? `${s.months} months` : '';
  return `Every ${[km, mo].filter(Boolean).join(' or ')}`;
};
