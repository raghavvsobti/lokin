/** Pure maths and wording for Car check. Nothing here reads a store or the clock. */
import { formatDay, formatDistance, formatMoney, plural, sumMoney, type DistanceUnit, type Money } from '@/lib/format';
import { live } from '@/lib/record';
import { addDays, addMonths, diffDays, type Day } from '@/lib/time';
import { shortDay, span } from '@/features/care/util';
import { PARTS, type Part } from './parts';
import type { OdometerReading, Vehicle, Visit } from './store';

export type Interval = { distance?: number; months?: number };

/** Default service intervals. Distances are per unit, months are the same everywhere. */
export function defaultIntervals(unit: DistanceUnit): Record<Part, Interval> {
  const km = unit === 'km';
  return {
    'Engine oil': { distance: km ? 6000 : 5000, months: 6 },
    'Oil filter': { distance: km ? 12000 : 10000, months: 12 },
    Wipers: { months: 12 },
    Tyres: { distance: km ? 40000 : 25000 },
    Battery: { months: 36 },
    'Brake pads': { distance: km ? 25000 : 15000 },
    'AC filter': { months: 12 },
  };
}

/** Short names for lines like `Oil due in 3 weeks`. */
export const SHORT: Record<Part, string> = {
  'Engine oil': 'Oil', 'Oil filter': 'Oil filter', Wipers: 'Wipers', Tyres: 'Tyres', Battery: 'Battery', 'Brake pads': 'Brake pads', 'AC filter': 'AC filter',
};

/** Distance a driver covers a day when we have no readings, only to place a reminder. */
const GUESS_PACE: Record<DistanceUnit, number> = { km: 40, mi: 25 };

/** Newest reading first: by day, then the one entered last. */
export const newestReading = (list: readonly OdometerReading[]): OdometerReading[] =>
  [...list].sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : b.createdAt - a.createdAt));

/** Newest visit first, then the higher odometer. */
export const newestVisit = (a: Visit, b: Visit): number => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.odometer - a.odometer);

/** The odometer now: the newest reading, or 0 with none. */
export function currentOdo(readings: readonly OdometerReading[]): number {
  return newestReading(live(readings))[0]?.value ?? 0;
}

/**
 * Distance a day, from the newest reading and the latest earlier one at least 14 days before it.
 * Null with fewer readings, or when the odometer did not move.
 */
export function pace(readings: readonly OdometerReading[]): number | null {
  const list = newestReading(live(readings));
  const last = list[0];
  if (!last) return null;
  const from = list.find((r) => diffDays(r.on, last.on) >= 14);
  if (!from) return null;
  const per = (last.value - from.value) / diffDays(from.on, last.on);
  return per > 0 ? per : null;
}

export type VehicleData = { vehicle: Vehicle; readings: readonly OdometerReading[]; visits: readonly Visit[] };

/** The latest visit that did a job, with that job. */
export function lastJob(visits: readonly Visit[], job: string) {
  for (const v of [...live(visits)].sort(newestVisit)) {
    const j = v.jobs.find((x) => x.job === job);
    if (j) return { visit: v, job: j };
  }
  return null;
}

export type PartStatus = {
  part: Part;
  interval: Interval;
  last: ReturnType<typeof lastJob>;
  /** Distance left. Negative when past. */
  distLeft?: number;
  daysLeft?: number;
  dueDay?: Day;
  dueKm?: number;
  /** 0 to 100 for the bar. */
  pct: number;
  urgency: number;
  due: boolean;
  overdue: boolean;
  /** `820 km left`, `3 weeks left`, `Overdue by 120 km`, `Not logged yet`. */
  left: string;
  /** The big number on the part screen: `820 km`, `3 weeks`, `Overdue`, `Not logged`. */
  big: string;
  dueLine: string;
  /** The earlier of the date limit and the date the distance limit is reached at the driver's pace. */
  dueBy?: Day;
  /** True when `dueBy` leans on a guessed pace because no readings exist yet. */
  guessed: boolean;
  done: string;
};

/** Where a part stands: due by distance or date, whichever comes first. */
export function status({ vehicle, readings, visits }: VehicleData, part: Part, today: Day): PartStatus {
  const interval = vehicle.intervals[part] ?? {};
  const odo = currentOdo(readings);
  const unit = vehicle.unit;
  const last = lastJob(visits.filter((v) => v.vehicleId === vehicle.id), part);
  const known = pace(readings);
  const dist = (n: number) => formatDistance(Math.max(0, n), unit);

  if (!last) {
    return { part, interval, last, pct: 0, urgency: 0, due: false, overdue: false, left: 'Not logged yet', big: 'Not logged', dueLine: 'Log the last change to start', guessed: false, done: '' };
  }
  const distLeft = interval.distance ? last.visit.odometer + interval.distance - odo : undefined;
  const dueKm = interval.distance ? last.visit.odometer + interval.distance : undefined;
  const dueDay = interval.months ? addMonths(last.visit.date, interval.months) : undefined;
  const daysLeft = dueDay ? diffDays(today, dueDay) : undefined;
  const distPct = interval.distance ? (odo - last.visit.odometer) / interval.distance : 0;
  const datePct = dueDay ? diffDays(last.visit.date, today) / Math.max(1, diffDays(last.visit.date, dueDay)) : 0;
  const urgency = Math.max(distPct, datePct);
  const overdue = (distLeft !== undefined && distLeft <= 0) || (daysLeft !== undefined && daysLeft <= 0);

  const perDay = known ?? GUESS_PACE[unit];
  const byDistance = distLeft !== undefined ? addDays(today, Math.max(0, distLeft) / perDay) : undefined;
  const dueBy = [dueDay, byDistance].filter((x): x is Day => !!x).sort()[0];

  const dayTxt = daysLeft !== undefined ? span(Math.max(0, daysLeft)) : known && distLeft !== undefined ? span(Math.max(0, distLeft) / known) : '';
  const left = overdue
    ? `Overdue by ${distLeft !== undefined && distLeft <= 0 ? formatDistance(-distLeft, unit) : plural(-(daysLeft ?? 0), 'day')}`
    : distLeft !== undefined ? `${dist(distLeft)} left` : `${dayTxt} left`;
  const big = overdue ? 'Overdue' : distLeft !== undefined ? dist(distLeft) : dayTxt;
  const dueLine = overdue
    ? 'Overdue. Get it done soon'
    : distLeft !== undefined && dayTxt ? `Due in ${dist(distLeft)} or ${dayTxt}, whichever comes first` : `Due in ${distLeft !== undefined ? dist(distLeft) : dayTxt}`;

  const when = last.visit.approx ? formatDay(last.visit.date, 'monthYear') : shortDay(last.visit.date, today);
  const price = last.job.price ? ` ${formatMoney(last.job.price)}${last.job.note ? ` ${last.job.note}` : ''}` : last.job.note ? ` ${last.job.note}` : '';
  const at = interval.distance && interval.months ? ` at ${formatDistance(last.visit.odometer, unit)}` : '';
  return {
    part, interval, last, distLeft, daysLeft, dueDay, dueKm, pct: Math.round(Math.max(0, Math.min(1, urgency)) * 100), urgency, due: urgency >= 0.8 || overdue, overdue,
    left, big, dueLine, dueBy, guessed: distLeft !== undefined && !known && !dueDay, done: `Done ${when}${price ? `.${price}` : ''}${at}`,
  };
}

/** Every part of the vehicle, most urgent logged ones first. */
export const allStatus = (d: VehicleData, today: Day): PartStatus[] => PARTS.map((p) => status(d, p, today));

/** What a visit cost: the total typed, else the sum of job prices when they share a currency. */
export function visitTotal(v: Pick<Visit, 'total' | 'jobs'>): Money | undefined {
  if (v.total) return v.total;
  const sums = sumMoney(v.jobs.flatMap((j) => (j.price ? [j.price] : [])));
  return sums.length === 1 ? sums[0] : undefined;
}

/** `Every 6,000 km or 6 months`, `Every 12 months`. */
export function everyText(i: Interval, unit: DistanceUnit): string {
  const parts = [i.distance ? formatDistance(i.distance, unit) : '', i.months ? plural(i.months, 'month') : ''].filter(Boolean);
  return parts.length ? `Every ${parts.join(' or ')}` : 'No interval set';
}

/** The newest visit that did a full service, else the newest visit, with the job it names. */
export function historyHead(visits: readonly Visit[]): { visit: Visit; job: string } | null {
  const list = [...live(visits)].sort(newestVisit);
  const full = list.find((v) => v.jobs.some((j) => j.job === 'Full service'));
  const v = full ?? list[0];
  if (!v) return null;
  return { visit: v, job: full ? 'Full service' : v.jobs[0]?.label ?? v.jobs[0]?.job ?? 'visit' };
}

/** The odometer at which a part is next due after a change at `odometer`, or null for a part with no distance interval. */
export function nextChangeAt(odometer: number, interval: Interval | undefined): number | null {
  return interval?.distance && odometer > 0 ? odometer + interval.distance : null;
}
