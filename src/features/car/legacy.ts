/** What the v1 and v2 builds of Car check saved, for the migration to v3. */
import { dropShifted } from '@/features/care/legacy';
import { deepEqual } from '@/lib/deep';

type V1Visit = { id?: string; date: string; approx?: boolean; km: number; garage?: string; bill?: { uri: string; name: string; pages?: number }; jobs: { job: string; price?: number; note?: string }[] };
type V1Car = { model?: string; odo?: number; visits?: V1Visit[]; reminders?: Record<string, unknown> };

const v = (date: string, km: number, garage: string, jobs: V1Visit['jobs'], approx?: boolean, bill?: V1Visit['bill']): V1Visit => ({ date, km, garage, jobs, approx, bill });
const LOCAL = 'Local garage';
const MARUTI = 'Maruti service centre';

/** The eight v1 sample visits, dated by the artboard. */
export const V1_VISITS: V1Visit[] = [
  v('2025-08-14', 37180, LOCAL, [{ job: 'Brake pads', price: 2100 }], true),
  v('2025-06-20', 37100, LOCAL, [{ job: 'AC filter', price: 650 }], true),
  v('2025-06-12', 37000, MARUTI, [{ job: 'Full service', price: 4700 }, { job: 'Engine oil', price: 2450 }, { job: 'Oil filter', price: 650 }], false, { uri: '', name: 'Maruti bill', pages: 1 }),
  v('2025-02-03', 33600, LOCAL, [{ job: 'Wipers', price: 900 }]),
  v('2024-12-10', 31200, MARUTI, [{ job: 'Full service', price: 4300 }, { job: 'Engine oil', price: 2300 }, { job: 'Oil filter', price: 600 }]),
  v('2024-06-04', 25400, LOCAL, [{ job: 'Engine oil', price: 2200 }, { job: 'Oil filter', price: 550 }]),
  v('2024-03-10', 24900, LOCAL, [{ job: 'Battery', price: 5600 }], true),
  v('2023-11-15', 24180, LOCAL, [{ job: 'Tyres', price: 18400, note: 'for 4' }], true),
];

/** Step 2: drop the v1 sample Swift and its visits when nobody changed them. */
export function dropV1Seed(old: V1Car) {
  const visits = dropShifted(old.visits ?? [], V1_VISITS, ['id']);
  const untouched = visits.length === 0 && old.model === 'Swift' && old.odo === 42180 && deepEqual(old.reminders ?? {}, {});
  return untouched ? { model: '', odo: 0, visits: [], reminders: {} } : { ...old, visits };
}

const minor = (n: unknown) => (typeof n === 'number' && n > 0 ? { minor: Math.round(n * 100), currency: 'INR' } : undefined);

export const KM_INTERVALS = {
  'Engine oil': { distance: 6000, months: 6 }, 'Oil filter': { distance: 12000, months: 12 }, Wipers: { months: 12 },
  Tyres: { distance: 40000 }, Battery: { months: 36 }, 'Brake pads': { distance: 25000 }, 'AC filter': { months: 12 },
};

/** Visits and readings saved before any vehicle exists carry this, and the first vehicle added adopts them. */
export const NO_VEHICLE = '';

/**
 * v2 (one car: a model, one odometer number, visits in km and rupees) to v3 (a vehicle, dated readings, visits as records).
 * A vehicle is made only from a model name the user kept: never a placeholder. Visits keep their ids.
 */
export function migrateV3(old: V1Car, at: number, today: string) {
  const visits = old.visits ?? [];
  const named = (old.model ?? '').trim();
  const vehicleId = named ? 'vehicle:migrated' : NO_VEHICLE;
  return {
    vehicles: named ? [{
      id: vehicleId, createdAt: at, updatedAt: at, deletedAt: null, name: named, kind: 'car', unit: 'km',
      intervals: KM_INTERVALS, reminders: Object.fromEntries(Object.entries(old.reminders ?? {}).filter(([, x]) => x).map(([k]) => [k, true])), notes: {},
    }] : [],
    readings: old.odo ? [{ id: 'reading:migrated', createdAt: at, updatedAt: at, deletedAt: null, vehicleId, on: today, value: old.odo }] : [],
    visits: visits.map((x, i) => {
      const priced = x.jobs.filter((j) => minor(j.price));
      const total = priced.reduce((a, j) => a + (j.price ?? 0), 0);
      return {
        id: x.id || `visit:migrated:${i}`, createdAt: at, updatedAt: at, deletedAt: null, vehicleId, date: x.date, ...(x.approx ? { approx: true } : {}),
        odometer: x.km, ...(x.garage && x.garage !== 'Garage' ? { garage: x.garage } : {}), ...(minor(total) ? { total: minor(total) } : {}),
        jobs: x.jobs.map((j) => ({ job: j.job, ...(minor(j.price) ? { price: minor(j.price) } : {}), ...(j.note ? { note: j.note } : {}) })),
        ...(x.bill?.uri ? { bill: { id: `legacy-bill-${i}`, path: x.bill.uri, kind: 'file', mime: 'application/octet-stream', bytes: 0, name: x.bill.name, createdAt: at, legacy: true } } : {}),
      };
    }),
  };
}
