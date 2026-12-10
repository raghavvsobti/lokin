/**
 * Derived numbers (D-stats, F5). A stat is a pure function of store snapshots and an instant.
 * Features declare `StatMap` entries and call `registerStats` in `src/features/<f>/selectors.ts`;
 * screens read them with `useStat` and never count rows themselves. `null` means no data.
 */
import { useCallback, useRef, useSyncExternalStore } from 'react';

import { deepEqual } from './deep';
import { registry } from './registry';
import type { StoreDataMap, StoreName } from './store';
import { addDays, atMin, dayKey, now, type Ms } from './time';

/** Snapshots of the stores a stat needs. Stores a stat does not list are not filled in. */
export type Snap = { [K in StoreName]: StoreDataMap[K] };

/** Declaration merged by each feature: `'habits.doneToday': { arg: void; value: number }`. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface StatMap {}
/** Every registered stat id. */
export type StatId = keyof StatMap;
/** The argument a stat takes. */
export type StatArg<K extends StatId> = StatMap[K] extends { arg: infer A } ? A : never;
/** The value a stat returns, without the `null` for no data. */
export type StatValue<K extends StatId> = StatMap[K] extends { value: infer V } ? V : never;

/** One stat. `fn` is pure: it reads `s` and `at` only and never calls `now()`. */
export type StatDef<K extends StatId> = {
  id: K;
  needs: readonly StoreName[];
  fn: (s: Snap, at: Ms, arg: StatArg<K>) => StatValue<K> | null;
  /** Recompute when the local day changes. Default true. */
  daily?: boolean;
};

type AnyDef = StatDef<StatId>;

const defs = new Map<string, AnyDef>();

/** Type helper that keeps `id`, `arg` and `value` tied together. */
export function defineStat<K extends StatId>(def: StatDef<K>): StatDef<K> {
  return def;
}

/** Add stats to the registry. Throws in dev when an id is registered twice. */
export function registerStats(list: readonly { id: StatId }[]): void {
  for (const d of list) {
    if (__DEV__ && defs.has(d.id)) throw new Error(`Stat "${d.id}" is registered twice`);
    defs.set(d.id, d as unknown as AnyDef);
  }
}

/** Every registered stat id. */
export function listStats(): StatId[] {
  return [...defs.keys()] as StatId[];
}

/** The stores one stat reads. */
export function statNeeds(id: StatId): readonly StoreName[] {
  return defs.get(id)?.needs ?? [];
}

function find(id: StatId): AnyDef {
  const def = defs.get(id);
  if (!def) throw new Error(`Stat "${id}" is not registered`);
  return def;
}

function snapOf(needs: readonly StoreName[]): Snap {
  return Object.fromEntries(needs.map((n) => [n, registry.get(n)?.snapshot()])) as unknown as Snap;
}

function compute<K extends StatId>(def: StatDef<K>, arg: StatArg<K>, at: Ms): StatValue<K> | null {
  return def.fn(snapOf(def.needs), at, arg);
}

/** Read a stat once. `at` defaults to the app clock. */
export function stat<K extends StatId>(id: K, arg?: StatArg<K>, at: Ms = now()): StatValue<K> | null {
  return compute(find(id) as unknown as StatDef<K>, arg as StatArg<K>, at);
}

/** Call `fn` at each local midnight until the returned function runs. */
function everyMidnight(fn: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const arm = () => {
    const wait = atMin(addDays(dayKey(), 1), 0) + 1000 - now();
    timer = setTimeout(() => {
      fn();
      arm();
    }, Math.max(1000, wait));
  };
  arm();
  return () => clearTimeout(timer);
}

/**
 * Read a stat in a component. It listens to the stores in `needs` and, for a daily stat, to
 * local midnight. A new result that deep equals the last one does not re-render.
 */
export function useStat<K extends StatId>(id: K, arg?: StatArg<K>): StatValue<K> | null {
  const def = find(id) as unknown as StatDef<K>;
  const argKey = JSON.stringify(arg ?? null);
  const version = useRef(0);
  const cache = useRef<{ version: number; id: string; argKey: string; value: StatValue<K> | null } | null>(null);
  const daily = def.daily !== false;

  const subscribe = useCallback(
    (notify: () => void) => {
      const bump = () => {
        version.current += 1;
        notify();
      };
      const offs = def.needs.map((n) => registry.get(n)?.subscribe(bump));
      if (daily) offs.push(everyMidnight(bump));
      return () => offs.forEach((off) => off?.());
    },
    [def, daily],
  );

  const read = (): StatValue<K> | null => {
    const last = cache.current;
    if (last && last.version === version.current && last.id === id && last.argKey === argKey) return last.value;
    const next = compute(def, arg as StatArg<K>, now());
    const value = last && last.id === id && last.argKey === argKey && deepEqual(last.value, next) ? last.value : next;
    cache.current = { version: version.current, id, argKey, value };
    return value;
  };
  return useSyncExternalStore(subscribe, read, read);
}
