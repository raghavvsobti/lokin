import { stat, type StatArg, type StatId, type StatValue } from '@/lib/stats';
import type { Ms } from '@/lib/time';

/** A stat, or null when its feature has no data or throws. */
export function read<K extends StatId>(id: K, arg: StatArg<K>, at: Ms): StatValue<K> | null {
  try { return (stat as (i: K, a: StatArg<K>, t: Ms) => StatValue<K> | null)(id, arg, at); } catch { return null; }
}
