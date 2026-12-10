import { newId, type Id } from './id';
import { now, type Ms } from './time';

/** The four fields every stored record carries. Deletes are soft (D4). */
export type BaseRecord = { id: Id; createdAt: Ms; updatedAt: Ms; deletedAt: Ms | null };

/** Fields a caller supplies to `create`: everything but the base fields, plus an optional id. */
export type New<T extends BaseRecord> = Omit<T, keyof BaseRecord> & Partial<Pick<T, 'id'>>;

const DAY_MS = 864e5;

/** Make a record. `at` defaults to `now()`. */
export function create<T extends BaseRecord>(data: New<T>, at: Ms = now()): T {
  return { ...data, id: data.id ?? newId(), createdAt: at, updatedAt: at, deletedAt: null } as unknown as T;
}

/** Copy a record with a patch and a new `updatedAt`. Never changes `id`, `createdAt` or `deletedAt`. */
export function touch<T extends BaseRecord>(rec: T, patch: Partial<Omit<T, keyof BaseRecord>> = {}, at: Ms = now()): T {
  return { ...rec, ...patch, id: rec.id, createdAt: rec.createdAt, deletedAt: rec.deletedAt, updatedAt: at };
}

/** Soft delete: sets `deletedAt` and `updatedAt`. */
export function remove<T extends BaseRecord>(rec: T, at: Ms = now()): T {
  return { ...rec, deletedAt: at, updatedAt: at };
}

/** Undo a soft delete inside the undo window. */
export function unremove<T extends BaseRecord>(rec: T, at: Ms = now()): T {
  return { ...rec, deletedAt: null, updatedAt: at };
}

/** Records that are not deleted, in the same order. */
export function live<T extends BaseRecord>(list: readonly T[]): T[] {
  return list.filter((r) => r.deletedAt === null);
}

/** Replace the record with the same id, or append it. */
export function upsert<T extends BaseRecord>(list: readonly T[], rec: T): T[] {
  return list.some((r) => r.id === rec.id) ? list.map((r) => (r.id === rec.id ? rec : r)) : [...list, rec];
}

/** Drop tombstones older than `keepMs` (30 days by default). Live records stay. */
export function purgeTombstones<T extends BaseRecord>(list: readonly T[], at: Ms, keepMs = 30 * DAY_MS): T[] {
  return list.filter((r) => r.deletedAt === null || at - r.deletedAt <= keepMs);
}
