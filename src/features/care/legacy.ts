/**
 * Helpers for the v1 to v3 migrations of the care stores. The v1 build shifted its sample dates to
 * the install day, so a v1 seed row matches the artboard row when every date moved by the same number
 * of days. The v1 build also made up ids for purchases and visits, so those keys can be ignored.
 */
import { deepEqual, isPlain, type Raw } from '@/lib/deep';
import { addDays, diffDays, isDay } from '@/lib/time';
import { fingerprint } from '@/lib/legacy-seeds';

/** The day the artboards were drawn on. v1 seed dates are relative to it. */
export const DESIGN_DAY = '2025-12-09';

/** `2025-03-12` style text, and nothing longer. */
const dayText = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && isDay(v);

function strip(v: unknown, ignore: readonly string[]): unknown {
  if (Array.isArray(v)) return v.map((x) => strip(x, ignore));
  if (!isPlain(v)) return v;
  return Object.fromEntries(Object.entries(v).filter(([k]) => !ignore.includes(k)).map(([k, x]) => [k, strip(x, ignore)]));
}

/** Collects `[row, seed]` date pairs in the same order from two plain trees. */
function datePairs(a: unknown, b: unknown, out: [string, string][]): void {
  if (dayText(a) && dayText(b)) out.push([a, b]);
  else if (Array.isArray(a) && Array.isArray(b)) a.forEach((x, i) => datePairs(x, b[i], out));
  else if (isPlain(a) && isPlain(b)) for (const k of Object.keys(a)) datePairs(a[k], b[k], out);
}

function moveDays(v: unknown, by: number): unknown {
  if (dayText(v)) return addDays(v, by);
  if (Array.isArray(v)) return v.map((x) => moveDays(x, by));
  if (!isPlain(v)) return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, moveDays(x, by)]));
}

/** True when `row` is the seed row with all its dates moved by one common number of days. */
export function sameShifted(row: unknown, seedRow: unknown, ignore: readonly string[] = []): boolean {
  const r = strip(row, ignore);
  const s = strip(seedRow, ignore);
  const pairs: [string, string][] = [];
  datePairs(r, s, pairs);
  const by = pairs.length ? diffDays(pairs[0][1], pairs[0][0]) : 0;
  return deepEqual(r, moveDays(s, by));
}

/** Removes v1 seed rows the user never changed from a list. */
export function dropShifted<T>(list: readonly T[], seedList: readonly unknown[], ignore: readonly string[] = []): T[] {
  return list.filter((row) => !seedList.some((s) => sameShifted(row, s, ignore)));
}

export type { Raw };

/**
 * True when a row's child list is the child list of a sample row, ignoring ids and dates.
 * A sample row the user renamed is kept, but the history it was born with is sample data.
 */
export function sampleChildren(children: readonly unknown[] | undefined, seedLists: readonly (readonly unknown[] | undefined)[]): boolean {
  if (!children?.length) return false;
  const mine = fingerprint(children);
  return seedLists.some((s) => !!s?.length && fingerprint(s) === mine);
}
