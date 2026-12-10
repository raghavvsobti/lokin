import { localePrefs, type DistanceUnit, type Money } from '@/lib/format';
import type { Id } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';
import { defaultIntervals, type Interval } from './logic';
import { dropV1Seed, migrateV3, NO_VEHICLE } from './legacy';
import type { Job, Part } from './parts';

export { PARTS, JOBS, isPart, type Part, type Job } from './parts';

export type Vehicle = BaseRecord & {
  /** What the person calls it. Never defaulted. */
  name: string;
  kind: 'car' | 'bike';
  unit: DistanceUnit;
  /** Per part, in the vehicle's unit. */
  intervals: Record<Part, Interval>;
  /** Parts the person asked to be reminded about. The planner makes the pings. */
  reminders: Partial<Record<Part, true>>;
  /** A free note per part, for example `5W-30`. */
  notes: Partial<Record<Part, string>>;
};

export type OdometerReading = BaseRecord & { vehicleId: Id; on: Day; value: number };
export type VisitJob = { job: Job; /** The name of an `Other` job. */ label?: string; price?: Money; note?: string };
export type Visit = BaseRecord & {
  vehicleId: Id;
  date: Day;
  /** Only the month is known. */
  approx?: boolean;
  /** In the vehicle's unit. */
  odometer: number;
  garage?: string;
  /** What the visit cost, only when the person typed it. */
  total?: Money;
  jobs: VisitJob[];
  bill?: MediaRef;
};

type CarData = { vehicles: Vehicle[]; readings: OdometerReading[]; visits: Visit[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    car: CarData;
  }
}

/** The unit a new vehicle starts with: from the settings and the device. */
export const defaultUnit = (): DistanceUnit => localePrefs().distanceUnit;

type Actions = {
  addVehicle: (v: { name: string; kind?: Vehicle['kind']; unit: DistanceUnit; odometer: number }) => Id;
  updateVehicle: (id: Id, p: Partial<Omit<Vehicle, keyof BaseRecord>>) => void;
  removeVehicle: (id: Id) => void;
  restoreVehicle: (id: Id) => void;
  addReading: (vehicleId: Id, value: number, on: Day) => Id;
  /** Replace the newest reading, for a typo. */
  replaceLatest: (vehicleId: Id, value: number, on: Day) => void;
  addVisit: (v: Omit<Visit, keyof BaseRecord>) => Id;
  updateVisit: (id: Id, p: Partial<Omit<Visit, keyof BaseRecord>>) => void;
  removeVisit: (id: Id) => void;
  restoreVisit: (id: Id) => void;
  setReminder: (vehicleId: Id, part: Part, on: boolean) => void;
};

/** A fresh install: no vehicle. */
export const empty = (): CarData => ({ vehicles: [], readings: [], visits: [] });

/** The sample Swift and its service history from the Car check artboards, dated relative to `at`. */
export const seed = (at: Ms): CarData => {
  const t = dayKey(at);
  const inr = (n: number): Money => ({ minor: n * 100, currency: 'INR' });
  const vehicleId = 'seed:car:swift';
  const vehicle: Vehicle = { id: vehicleId, createdAt: at, updatedAt: at, deletedAt: null, name: 'Swift', kind: 'car', unit: 'km', intervals: defaultIntervals('km'), reminders: {}, notes: {} };
  const reading = (n: number, ago: number, value: number): OdometerReading => ({ id: `seed:car:reading-${n}`, createdAt: at, updatedAt: at, deletedAt: null, vehicleId, on: addDays(t, -ago), value });
  const LOCAL = 'Local garage';
  const MARUTI = 'Maruti service centre';
  const visit = (n: number, ago: number, odometer: number, garage: string, jobs: [Job, number, string?][], approx = false): Visit => ({
    id: `seed:car:visit-${n}`, createdAt: at, updatedAt: at, deletedAt: null, vehicleId, date: addDays(t, -ago), odometer, garage, ...(approx ? { approx } : {}),
    total: inr(jobs.reduce((a, j) => a + j[1], 0)), jobs: jobs.map(([job, price, note]) => ({ job, price: inr(price), ...(note ? { note } : {}) })),
  });
  return {
    vehicles: [vehicle],
    readings: [reading(0, 60, 40200), reading(1, 30, 41200), reading(2, 0, 42180)],
    visits: [
      visit(0, 117, 37180, LOCAL, [['Brake pads', 2100]], true),
      visit(1, 172, 37100, LOCAL, [['AC filter', 650]], true),
      visit(2, 180, 37000, MARUTI, [['Full service', 4700], ['Engine oil', 2450], ['Oil filter', 650]]),
      visit(3, 309, 33600, LOCAL, [['Wipers', 900]]),
      visit(4, 364, 31200, MARUTI, [['Full service', 4300], ['Engine oil', 2300], ['Oil filter', 600]]),
      visit(5, 553, 25400, LOCAL, [['Engine oil', 2200], ['Oil filter', 550]]),
      visit(6, 639, 24900, LOCAL, [['Battery', 5600]], true),
      visit(7, 755, 24180, LOCAL, [['Tyres', 18400, 'for 4']], true),
    ],
  };
};

export const useCar = persisted('car', {
  version: 3,
  empty,
  seed,
  migrations: {
    2: (old) => dropV1Seed(old as never) as never,
    3: (old, ctx) => migrateV3(old as never, ctx.now, dayKey(ctx.now)) as never,
  },
  media: (d) => d.visits.flatMap((v) => (v.bill ? [v.bill] : [])),
  actions: (set): Actions => ({
    addVehicle: (v) => {
      const rec = create<Vehicle>({ name: v.name.trim(), kind: v.kind ?? 'car', unit: v.unit, intervals: defaultIntervals(v.unit), reminders: {}, notes: {} });
      const reading = create<OdometerReading>({ vehicleId: rec.id, on: dayKey(), value: v.odometer });
      // Visits and readings migrated before any vehicle existed belong to the first one added.
      const adopt = <T extends BaseRecord & { vehicleId: Id }>(x: T): T => (x.vehicleId === NO_VEHICLE ? touch(x, { vehicleId: rec.id } as Partial<T>) : x);
      set((s) => ({ vehicles: [...s.vehicles, rec], readings: [...s.readings.map(adopt), reading], visits: s.visits.map(adopt) }));
      return rec.id;
    },
    updateVehicle: (id, p) => set((s) => ({ vehicles: s.vehicles.map((v) => (v.id === id ? touch(v, p) : v)) })),
    removeVehicle: (id) => set((s) => ({ vehicles: s.vehicles.map((v) => (v.id === id ? remove(v) : v)) })),
    restoreVehicle: (id) => set((s) => ({ vehicles: s.vehicles.map((v) => (v.id === id ? unremove(v) : v)) })),
    addReading: (vehicleId, value, on) => {
      const rec = create<OdometerReading>({ vehicleId, on, value });
      set((s) => ({ readings: [...s.readings, rec] }));
      return rec.id;
    },
    replaceLatest: (vehicleId, value, on) =>
      set((s) => {
        const mine = s.readings.filter((r) => r.vehicleId === vehicleId && r.deletedAt === null).sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : b.createdAt - a.createdAt));
        const top = mine[0];
        return { readings: top ? s.readings.map((r) => (r.id === top.id ? touch(r, { value, on }) : r)) : [...s.readings, create<OdometerReading>({ vehicleId, on, value })] };
      }),
    addVisit: (v) => {
      const rec = create<Visit>(v);
      set((s) => ({ visits: [...s.visits, rec] }));
      return rec.id;
    },
    updateVisit: (id, p) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? touch(v, p) : v)) })),
    removeVisit: (id) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? remove(v) : v)) })),
    restoreVisit: (id) => set((s) => ({ visits: s.visits.map((v) => (v.id === id ? unremove(v) : v)) })),
    setReminder: (vehicleId, part, on) =>
      set((s) => ({
        vehicles: s.vehicles.map((v) => {
          if (v.id !== vehicleId) return v;
          const { [part]: _off, ...rest } = v.reminders;
          return touch(v, { reminders: on ? { ...rest, [part]: true } : rest });
        }),
      })),
  }),
});

/** The vehicle on screen: the first live one. One vehicle in the UI for now, the data allows more. */
export function useVehicle(): Vehicle | undefined {
  return useCar((s) => s.vehicles.find((v) => v.deletedAt === null));
}
