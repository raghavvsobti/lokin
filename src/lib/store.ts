import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { persist, type PersistOptions, type PersistStorage, type StorageValue } from 'zustand/middleware';
import type { Mutate } from 'zustand/vanilla';

import { deepEqual, deepMergeDefaults, isPlain, pick, type Raw } from './deep';
import { newId } from './id';
import type { MediaRef } from './media';
import { registry, setHealth } from './registry';
import { storage } from './storage';
import { dropLegacySeed } from './legacy-seeds';
import versions from './store-versions.json';
import { now, type Ms } from './time';

/** Each feature store adds its data type here: `declare module '@/lib/store' { interface StoreDataMap { habits: HabitsData } }`. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface StoreDataMap {}

/** The name of a converted store. */
export type StoreName = keyof StoreDataMap;

/** Helpers a migration step can use. */
export type MigrateCtx = {
  now: Ms;
  /** Drops v1 seed rows the user never changed: same id and deep equal content. */
  dropSeed<T extends { id: string }>(list: readonly T[], v1Seed: readonly T[]): T[];
};

/** One migration step. Key `n` in `migrations` turns version n-1 into n. */
export type Migration = (old: Raw, ctx: MigrateCtx) => Raw;

type Patch<D> = Partial<D> | ((d: D) => Partial<D>);

/** `D` with every key spelled out. Only the keys `empty()` names are saved, so an optional one left out is lost on the next launch. */
export type Full<D> = { [K in keyof Required<D>]: D[K] };

/** Everything a store declares. */
export type StoreSpec<D extends object, A extends object> = {
  /** 2 for every converted store. Must equal `store-versions.json`. */
  version: number;
  /** Pure. No dates before now, no people, counts 0. Names every key, optional ones too: a key it leaves out is never saved. */
  empty: () => Full<D>;
  /** Artboard sample data with dates relative to `now`. Required unless `sync` is `'local'`. */
  seed?: (now: Ms) => D;
  migrations?: Record<number, Migration>;
  /** Device-only keys: persisted but not in snapshot, export or sync. */
  local?: readonly (keyof D & string)[];
  /** Every MediaRef the data holds, tombstoned records included. */
  media?: (d: D) => MediaRef[];
  /** Read in P2. Default `'records'`. */
  sync?: 'records' | 'doc' | 'local';
  actions: (set: (patch: Patch<D>) => void, get: () => D & A) => A;
};

type Persisted<S> = Mutate<StoreApi<S>, [['zustand/persist', unknown]]>;
type Bound<S> = UseBoundStore<Persisted<S>>;

const ctx = (at: Ms): MigrateCtx => ({
  now: at,
  dropSeed: (list, v1Seed) => list.filter((row) => !v1Seed.some((s) => s.id === row.id && deepEqual(s, row))),
});

const hasId = (r: unknown): r is { id: string } => isPlain(r) && typeof r.id === 'string';

/** A copy of `row` with the named keys removed at every depth. */
const without = (row: unknown, keys: readonly string[]): unknown => {
  if (Array.isArray(row)) return row.map((r) => without(r, keys));
  if (!isPlain(row)) return row;
  return Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)).map(([k, v]) => [k, without(v, keys)]));
};

/**
 * A migration step that removes sample data the user never touched. Arrays lose rows that
 * equal a v1 seed row (same id and same content), other keys go back to `empty()` when they
 * still equal the v1 seed. Name keys in `ignore` when the v1 seed made them up (random ids,
 * times relative to install day): rows then match on the remaining content alone, at any depth.
 */
export function dropSeedStep<D extends object>(v1Seed: () => D, empty: () => D, ignore: readonly string[] = []): Migration {
  return (old, c) => {
    const seed = v1Seed() as Raw;
    const blank = empty() as Raw;
    const out: Raw = { ...old };
    for (const k of Object.keys(old)) {
      const mine = old[k];
      const theirs = seed[k];
      if (Array.isArray(mine) && Array.isArray(theirs)) {
        out[k] =
          ignore.length === 0 && mine.every(hasId)
            ? c.dropSeed(mine, theirs.filter(hasId))
            : mine.filter((row) => !theirs.some((s) => deepEqual(without(s, ignore), without(row, ignore))));
      } else if (k in seed && k in blank && deepEqual(mine, theirs)) {
        out[k] = blank[k];
      }
    }
    return out;
  };
}

type Control = {
  options: <S extends object>(parts: { empty: () => Raw; keys: () => string[] }) => PersistOptions<S, Raw>;
  /** Make a read-only store writable again. Only after its data was replaced (erase, demo off). */
  unlock: () => void;
};

/**
 * Write one value straight to disk, past the debounce, and read it back.
 * @returns true when the value is stored
 */
async function writeNow(key: string, value: string): Promise<boolean> {
  await storage.set(key, value);
  await storage.flush();
  return (await storage.get(key)) === value;
}

/**
 * The persist options every store shares: hydration, backup, migration, corruption, read-only.
 * Nothing is written before the saved value has been read, so a listener that changes a store
 * during launch can never replace the user's data with `empty()`.
 */
function control(name: string, version: number, migrations: Record<number, Migration>): Control {
  const key = `lokin.${name}`;
  let readonly = false;
  let loaded = false;
  let readFailed = false;
  let lastRaw: string | null = null;

  const lock = (log: string) => {
    readonly = true;
    setHealth(name, 'readonly');
    console.error(log);
  };

  const pstorage: PersistStorage<Raw> = {
    getItem: async (k) => {
      let raw: string | null;
      try {
        raw = await storage.get(k);
      } catch {
        readFailed = true;
        lock(`STORE_READ_FAIL ${name}`);
        return null;
      } finally {
        loaded = true;
      }
      // A read that failed before and works now: the data on disk was never touched, so writing may resume.
      if (readFailed) {
        readFailed = false;
        readonly = false;
        setHealth(name, 'ok');
      }
      if (raw === null) return null;
      let parsed: StorageValue<Raw> | null = null;
      try {
        const value = JSON.parse(raw) as StorageValue<Raw>;
        if (isPlain(value) && isPlain(value.state)) parsed = value;
      } catch {
        parsed = null;
      }
      if (parsed) {
        lastRaw = raw;
        return parsed;
      }
      // Keep the unreadable value before anything can overwrite it. If the copy cannot be
      // written, stay read-only so the original stays on disk.
      if (!(await writeNow(`${k}.corrupt.${now()}`, raw))) {
        lock(`STORE_CORRUPT_COPY_FAIL ${name}`);
        return null;
      }
      await storage.remove(k);
      setHealth(name, 'recovered');
      return null;
    },
    setItem: async (k, value) => {
      if (readonly || !loaded) return;
      await storage.set(k, JSON.stringify(value));
    },
    removeItem: (k) => storage.remove(k),
  };

  return {
    unlock: () => {
      readonly = false;
      setHealth(name, 'ok');
    },
    options: ({ empty, keys }) => ({
      name: key,
      version,
      storage: pstorage as never,
      partialize: (s) => pick(s, keys()) as never,
      migrate: async (saved, from) => {
        if (from > version) {
          lock(`STORE_NEWER ${name} v${from}`);
          return saved as never;
        }
        if (lastRaw !== null && !(await writeNow(`${key}.bak`, lastRaw))) {
          lock(`MIGRATE_BACKUP_FAIL ${name} v${from}`);
          return saved as never;
        }
        let data = JSON.parse(JSON.stringify(saved)) as Raw;
        const c = ctx(now());
        try {
          // Data from the first APK: strip its sample rows before the store's own steps see it.
          if (from <= 1) data = dropLegacySeed(name, data);
          for (let v = from + 1; v <= version; v++) data = migrations[v]?.(data, c) ?? data;
        } catch {
          lock(`MIGRATE_FAIL ${name} v${from}`);
          return saved as never;
        }
        return data as never;
      },
      merge: (saved, current) => (saved === undefined ? current : { ...current, ...(deepMergeDefaults(saved, empty()) as Raw) }),
    }),
  };
}

/** Pick the data keys of a state, optionally leaving some out. */
const dataOf = (state: object, keys: readonly string[], leave: readonly string[] = []) =>
  pick(state, keys.filter((k) => !leave.includes(k)));

function assertDev(name: string, version: number): void {
  if (!__DEV__) return;
  if (registry.has(name)) throw new Error(`Store "${name}" is registered twice`);
  const want = (versions as Record<string, number>)[name];
  if (want !== version) throw new Error(`Store "${name}" has version ${version} but store-versions.json says ${want}`);
}

type EntryParts = {
  name: string;
  version: number;
  sync: 'records' | 'doc' | 'local';
  seed?: (now: Ms) => Raw;
  media?: (d: Raw) => MediaRef[];
  empty: () => Raw;
  keys: string[];
  local: readonly string[];
  api: Persisted<Raw>;
  unlock: () => void;
};

function register(p: EntryParts): void {
  const shared = p.keys.filter((k) => !p.local.includes(k));
  const { api } = p;
  registry.register({
    name: p.name as StoreName,
    version: p.version,
    sync: p.sync,
    hasSeed: !!p.seed,
    hydrated: () => api.persist.hasHydrated(),
    whenHydrated: () =>
      new Promise<void>((resolve) => {
        if (api.persist.hasHydrated()) return resolve();
        const off = api.persist.onFinishHydration(() => {
          off();
          resolve();
        });
      }),
    isEmpty: (ignore = []) => deepEqual(dataOf(api.getState(), shared, ignore), dataOf(p.empty(), shared, ignore)),
    reset: () => {
      // The old data is gone, so whatever made the store read-only no longer applies.
      p.unlock();
      api.setState(p.empty() as never);
    },
    applySeed: (at) => {
      if (p.seed) api.setState(p.seed(at) as never);
    },
    snapshot: () => dataOf(api.getState(), shared),
    restore: (data) => api.setState(dataOf(data as object, shared) as never),
    mediaRefs: () => (p.media ? p.media(dataOf(api.getState(), p.keys)) : []),
    health: () => registry.healthOf(p.name),
    subscribe: (fn) => api.subscribe(() => fn()),
  });
}

/**
 * A zustand store saved on the phone under `lokin.<name>`. Declare `empty`, `seed`, `migrations`
 * and `actions` (F1.4). Hydration, backup, migration and recovery are handled here.
 */
export function persisted<N extends StoreName, A extends object>(name: N, spec: StoreSpec<StoreDataMap[N], A>): Bound<StoreDataMap[N] & A> {
  return build(name, spec as unknown as StoreSpec<object, object>) as unknown as Bound<StoreDataMap[N] & A>;
}

function build(name: string, spec: StoreSpec<object, object>): Bound<object> {
  assertDev(name, spec.version);
  const keys = Object.keys(spec.empty());
  const local = (spec.local ?? []) as readonly string[];
  const ctl = control(name, spec.version, spec.migrations ?? {});
  const opts = ctl.options<object>({ empty: spec.empty as () => Raw, keys: () => keys });
  const store = create<object>()(
    persist((set, get) => ({ ...spec.empty(), ...spec.actions(set as never, get as never) }), opts as never),
  ) as unknown as Persisted<Raw> & Bound<object>;
  register({
    name,
    version: spec.version,
    sync: spec.sync ?? 'records',
    seed: spec.seed as EntryParts['seed'],
    media: spec.media as EntryParts['media'],
    empty: spec.empty as () => Raw,
    keys,
    local,
    api: store,
    unlock: ctl.unlock,
  });
  return store;
}

/** @deprecated Use `newId()` from `@/lib/id`. Kept until the last screen that calls it is converted. */
export const uid = (): string => newId();
