import { atMin, dayKey, daysInMonth, DAY_MS, eachDay, isLeap, MIN_MS, parseDay, weekday, type Day, type Min, type Ms } from '../time';
import { getEnv } from './env';
import type { Occurrence, PingRequest, When } from './types';

/** Options for `expand`. */
export type ExpandOpts = {
  /** Zone for the day grid. Defaults to the active zone. */
  tz?: string;
  /** Keep only the first `max` occurrences. */
  max?: number;
};

const isMin = (m: unknown): boolean => Number.isInteger(m) && (m as number) >= 0 && (m as number) <= 1439;
const isWeekday = (d: unknown): boolean => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6;

/**
 * True when a `When` can be scheduled: minutes are whole and inside a day, weekday lists are not
 * empty, months run 1 to 12, days exist in some year, and an interval moves forward. A planner
 * bug that breaks this must cost one request, never the whole reconcile (or a hang).
 */
export function isValidWhen(w: When): boolean {
  switch (w.type) {
    case 'once':
      return Number.isFinite(w.at);
    case 'daily':
      return isMin(w.min);
    case 'weekly':
      return isMin(w.min) && w.days.length > 0 && w.days.every(isWeekday);
    case 'monthly':
      return isMin(w.min) && Number.isInteger(w.day) && w.day >= 1 && w.day <= 31;
    case 'yearly':
      return isMin(w.min) && Number.isInteger(w.month) && w.month >= 1 && w.month <= 12 && Number.isInteger(w.day) && w.day >= 1 && w.day <= daysInMonth(2028, w.month);
    case 'interval':
      return isMin(w.fromMin) && isMin(w.toMin) && w.fromMin <= w.toMin && Number.isInteger(w.gapMin) && w.gapMin >= 1 && (w.days === undefined || (w.days.length > 0 && w.days.every(isWeekday)));
    default:
      return false;
  }
}

/** The times of day a `When` rings on `day`, in minutes. Empty when it does not ring that day. */
function minutesOn(w: When, day: Day): Min[] {
  const { y, m, d } = parseDay(day);
  switch (w.type) {
    case 'once':
      return [];
    case 'daily':
      return [w.min];
    case 'weekly':
      return w.days.includes(weekday(day)) ? [w.min] : [];
    case 'monthly':
      return d === Math.min(w.day, daysInMonth(y, m)) ? [w.min] : [];
    case 'yearly': {
      const common = w.month === 2 && w.day === 29 && !isLeap(y);
      const target = common ? (w.feb29 === 'mar1' ? { m: 3, d: 1 } : { m: 2, d: 28 }) : { m: w.month, d: w.day };
      return m === target.m && d === target.d ? [w.min] : [];
    }
    case 'interval': {
      if (w.days && !w.days.includes(weekday(day))) return [];
      const out: Min[] = [];
      for (let t = w.fromMin; t <= w.toMin; t += w.gapMin) out.push(t);
      return out;
    }
  }
}

/**
 * The occurrences of a request after `at` and up to `horizonDays` later, in
 * time order. `skip` days are left out. `followUps` repeat the first one only.
 */
export function expand(req: PingRequest, at: Ms, horizonDays: number, opts: ExpandOpts = {}): Occurrence[] {
  const w = req.when;
  const tz = (w.type === 'yearly' && w.tz) || opts.tz || getEnv().tz();
  const end = at + horizonDays * DAY_MS;
  const found: Occurrence[] = [];
  if (w.type === 'once') {
    if (w.at > at) found.push({ key: req.key, at: w.at, req });
  } else {
    const skip = new Set(req.skip ?? []);
    for (const day of eachDay({ from: dayKey(at, tz), to: dayKey(end, tz) })) {
      if (skip.has(day)) continue;
      for (const min of minutesOn(w, day)) {
        const t = atMin(day, min, tz);
        if (t > at && t <= end) found.push({ key: `${req.key}@${day}${w.type === 'interval' ? `T${min}` : ''}`, at: t, req });
      }
    }
  }
  found.sort((a, b) => a.at - b.at);
  const kept = opts.max === undefined ? found : found.slice(0, opts.max);
  const first = kept[0];
  if (!req.followUps || !first) return kept;
  const extra = Array.from({ length: req.followUps.times }, (_, i): Occurrence => ({ key: `${first.key}+f${i + 1}`, at: first.at + (i + 1) * req.followUps!.gapMin * MIN_MS, req: req.followBodies?.length ? { ...req, body: req.followBodies[Math.min(i, req.followBodies.length - 1)]! } : req }));
  return [...kept, ...extra];
}

/** How far ahead, and how many, the engine schedules one request as individual DATE triggers. */
export function chainSpec(w: When): { horizonDays: number; max?: number } {
  switch (w.type) {
    case 'interval':
      return { horizonDays: 2 };
    case 'monthly':
      return { horizonDays: 400, max: 12 };
    case 'yearly':
      return w.month === 2 && w.day === 29 ? { horizonDays: 366 * 12, max: 12 } : { horizonDays: 400, max: 2 };
    default:
      return { horizonDays: 7 };
  }
}

/** The next ring of a request after `at`, or null when it has none soon. */
export function nextOccurrence(req: PingRequest, at: Ms, tz?: string): Occurrence | null {
  const horizonDays = req.when.type === 'once' ? 0 : chainSpec(req.when).horizonDays;
  return expand({ ...req, followUps: undefined }, at, horizonDays, { tz, max: 1 })[0] ?? null;
}
