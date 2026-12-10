import { registry } from '../registry';
import type { StoreName } from '../store';
import { isSignedIn, useSettings } from '../settings';
import { activeTz, deviceTz, now, type Ms } from '../time';
import type { QuietCfg, Snap } from './types';

/**
 * Everything the engine reads from the rest of the app, behind one seam so the engine can be
 * tested with a fixed clock. The defaults read the real modules.
 *
 * `isLocked` and `isRoute` default to "unlocked" and "every name is a route" until the Gate
 * exposes its lock state and `src/lib/routes.ts` lists `ROUTES`. Wire them with `configureNotify`.
 */
export type NotifyEnv = {
  now: () => Ms;
  /** The zone reminders follow (D35). */
  tz: () => string;
  /** The phone's own zone. */
  deviceTz: () => string;
  quiet: () => QuietCfg;
  demo: () => boolean;
  /** True while the app lock hides the app. */
  isLocked: () => boolean;
  isSignedIn: () => boolean;
  /** True when `name` is a known artboard route. */
  isRoute: (name: string) => boolean;
  snapshot: (needs: readonly string[]) => Snap;
  /** Call `cb` when any of the named stores change. Returns the unsubscribe. */
  subscribe: (needs: readonly string[], cb: () => void) => () => void;
};

const defaults: NotifyEnv = {
  now,
  tz: activeTz,
  deviceTz,
  quiet: () => {
    const s = useSettings.getState();
    return { on: s.quietOn, from: s.quietFromMin, to: s.quietToMin };
  },
  demo: () => useSettings.getState().demo,
  isLocked: () => false,
  isSignedIn: () => isSignedIn(useSettings.getState()),
  isRoute: () => true,
  snapshot: (needs) => {
    const all = registry.snapshotAll();
    return Object.fromEntries(needs.filter((n) => n in all).map((n) => [n, all[n]]));
  },
  subscribe: (needs, cb) => {
    const offs = needs.flatMap((n) => {
      const entry = registry.get(n as StoreName);
      return entry ? [entry.subscribe(cb)] : [];
    });
    return () => offs.forEach((off) => off());
  },
};

let current: NotifyEnv = defaults;

/** The live env. */
export const getEnv = (): NotifyEnv => current;

/** Override parts of the env. Used at startup to wire real sources, and in tests. */
export function configureNotify(patch: Partial<NotifyEnv>): void {
  current = { ...current, ...patch };
}

/** Back to the defaults. */
export function resetNotifyEnv(): void {
  current = defaults;
}
