import { eraseThisPhone, type EraseReport } from './erase';
import { registry } from './registry';
import { setSettings, useSettings } from './settings';
import { now } from './time';

/** `has-data` means demo cannot start because the user already has something saved. */
export type DemoResult = { ok: true } | { ok: false; reason: 'has-data' };

/** Turn the sample data on. Only works while no store holds user data (D7). */
export function applyDemo(on: true, at?: number): DemoResult;
/** Turn the sample data off: wipe every store, keep name and onboarding, land on an empty app. */
export function applyDemo(on: false): Promise<EraseReport>;
export function applyDemo(on: boolean, at: number = now()): DemoResult | Promise<EraseReport> {
  if (!on) return eraseThisPhone({ keepIdentity: true });
  if (registry.hasUserData()) return { ok: false, reason: 'has-data' };
  registry.seedAll(at);
  const s = useSettings.getState();
  setSettings({ demo: true, demoLoadedAt: at, mode: s.mode === 'none' ? 'local' : s.mode, onboarded: true, createdAt: s.createdAt ?? at });
  return { ok: true };
}

/** A build made with `EXPO_PUBLIC_DEMO=1` starts in demo. */
export function demoFromBuild(): boolean {
  return process.env.EXPO_PUBLIC_DEMO === '1';
}

/**
 * Call once at boot. On a demo build, a first launch (nobody signed in, nothing saved) turns demo on.
 * @returns the result of `applyDemo`, or null when it did nothing
 */
export async function bootDemo(): Promise<DemoResult | null> {
  if (!demoFromBuild()) return null;
  await registry.whenHydrated();
  const s = useSettings.getState();
  if (s.demo || s.mode !== 'none' || registry.hasUserData()) return null;
  return applyDemo(true);
}
