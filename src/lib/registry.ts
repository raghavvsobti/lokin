import { useSyncExternalStore } from 'react';

import type { MediaRef } from './media';
import type { Ms } from './time';
import type { StoreName } from './store';

/** `ok` is normal. `recovered` means corrupt data was set aside. `readonly` means writes are dropped. */
export type StoreHealth = 'ok' | 'recovered' | 'readonly';

/** What the registry knows about one store. */
export type StoreEntry = {
  name: StoreName;
  version: number;
  sync: 'records' | 'doc' | 'local';
  hasSeed: boolean;
  hydrated(): boolean;
  whenHydrated(): Promise<void>;
  /** Data minus local keys deep equals `empty()`. Keys named in `ignore` are left out of both sides. */
  isEmpty(ignore?: readonly string[]): boolean;
  /** Back to `empty()`, local keys too. */
  reset(): void;
  applySeed(now: Ms): void;
  /** Data without actions and local keys. */
  snapshot(): unknown;
  /** Replace data, keep local keys, run no migration. */
  restore(data: unknown): void;
  mediaRefs(): MediaRef[];
  health(): StoreHealth;
  /** Call `fn` after every change to the store's state. Returns the unsubscribe. Feeds `useStat` (F5). */
  subscribe(fn: () => void): () => void;
};

/** Settings keys that say who the user is, not what they have made. */
const IDENTITY_KEYS = ['name', 'mode', 'onboarded', 'onboarding', 'createdAt'] as const;
/** Stores that never count as user data. */
const NEVER_USER_DATA: readonly string[] = ['pings', 'inbox', 'usage'];
/** Keys a store writes on its own, just from looking around: they never make the app count as used. */
const NOT_MADE_BY_USER: Record<string, readonly string[]> = { settings: [...IDENTITY_KEYS, 'webLayout', 'homeTop', 'squadTop'], discover: ['first'],
  // Coming holidays are named by the app. A mode set by hand also fills `ownDays`, so it still counts.
  today: ['modeDays', 'autoDays'] };
const DEFAULT_CAP_MS = 2000;

const entries = new Map<string, StoreEntry>();
const health = new Map<string, StoreHealth>();
const listeners = new Set<() => void>();
let healthSnapshot: Record<string, StoreHealth> = {};

/** Record a store's health. Used by `persisted`. */
export function setHealth(name: string, h: StoreHealth): void {
  health.set(name, h);
  healthSnapshot = Object.fromEntries(health);
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Re-render when any store's health changes. */
export function useStoreHealth(): Record<string, StoreHealth> {
  return useSyncExternalStore(subscribe, () => healthSnapshot, () => healthSnapshot);
}

/** The list of every persisted store. */
export const registry = {
  /** Called by `persisted()`. */
  register(e: StoreEntry): void {
    entries.set(e.name, e);
    if (!health.has(e.name)) setHealth(e.name, 'ok');
  },
  list(): StoreEntry[] {
    return [...entries.values()];
  },
  get(name: StoreName): StoreEntry | undefined {
    return entries.get(name);
  },
  has(name: string): boolean {
    return entries.has(name);
  },
  /** True when any store holds something the user made. Identity keys, pings and inbox are ignored. */
  hasUserData(): boolean {
    return [...entries.values()].some((e) => {
      if (NEVER_USER_DATA.includes(e.name)) return false;
      return !e.isEmpty(NOT_MADE_BY_USER[e.name] ?? []);
    });
  },
  /** Fill every store that has a seed. */
  seedAll(now: Ms): void {
    entries.forEach((e) => {
      if (e.hasSeed) e.applySeed(now);
    });
  },
  resetAll(): void {
    entries.forEach((e) => e.reset());
  },
  snapshotAll(): Record<string, unknown> {
    return Object.fromEntries([...entries.values()].map((e) => [e.name, e.snapshot()]));
  },
  /** Wait for stores to hydrate, but never longer than `capMs` (D33). */
  whenHydrated(names?: StoreName[], capMs: number = DEFAULT_CAP_MS): Promise<'ok' | 'timeout'> {
    const chosen = names ? names.map((n) => entries.get(n)).filter((e): e is StoreEntry => !!e) : [...entries.values()];
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve('timeout'), capMs);
      void Promise.all(chosen.map((e) => e.whenHydrated())).then(() => {
        clearTimeout(timer);
        resolve('ok');
      });
    });
  },
  healthOf(name: string): StoreHealth {
    return health.get(name) ?? 'ok';
  },
  /** Test helper: forget every store. */
  clear(): void {
    entries.clear();
    health.clear();
    healthSnapshot = {};
  },
};
