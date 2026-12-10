/**
 * Canonical stats from F5.1 that no feature owns yet. Each one reports no data (`null`).
 * An owner moves its stats to `src/features/<feature>/selectors.ts`: declare the real
 * `StatMap` entry, register the real `defineStat`, and delete the line here (a stat
 * registered twice throws in dev). Until then screens keep their own counts.
 */
import { registerStats, type StatId } from '@/lib/stats';
import type { Day, DayRange } from '@/lib/time';

/** A record whose shape its owner has not declared yet. */
type Rec = Record<string, unknown>;

declare module '@/lib/stats' {
  interface StatMap {
  }
}

const pending = (id: StatId) => ({ id, needs: [] as const, fn: () => null });

registerStats([
]);
