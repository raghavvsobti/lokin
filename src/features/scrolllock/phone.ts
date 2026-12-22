import { LokinScroll } from '../../../modules/lokin-scroll/src';

import { readCounts, serviceConfig, type Counts, type LockSettings } from './logic';
import { useScrollLock } from './store';

/** True when this build carries Scroll lock (Android, a build from after it was added). */
export const canLock = (): boolean => LokinScroll != null;

/** True once "lokin Scroll lock" is switched on in the phone's Accessibility settings. */
export function serviceOn(): boolean {
  try { return LokinScroll?.isOn() ?? false; } catch { return false; }
}

/** Give up the accessibility permission from inside lokin. False when this build or phone could not. */
export function serviceOff(): boolean {
  try { return LokinScroll?.turnOff?.() ?? false; } catch { return false; }
}

export async function openAccessibility(): Promise<void> {
  try { await LokinScroll?.openAccessibility(); } catch { /* no such page on this phone */ }
}

export async function openAppInfo(): Promise<void> {
  try { await LokinScroll?.openAppInfo(); } catch { /* no such page on this phone */ }
}

export type TestAction = 'streak0' | 'streakNew' | 'today';
/** True when this build carries the try-it-out actions. */
export const canTest = (): boolean => typeof LokinScroll?.test === 'function';
/** Burn the streak, start a new one, or wipe today's count. For trying the lock out. */
export function testAction(a: TestAction): void {
  try { LokinScroll?.test?.(a); } catch { /* nothing changed */ }
}

export function counts(today: string): Counts {
  let json: string | null = null;
  try { json = LokinScroll?.read() ?? null; } catch { /* zeros */ }
  return readCounts(json, today);
}

const settingsOf = (s: LockSettings): LockSettings => ({ on: s.on, limit: s.limit, counter: s.counter, feeds: s.feeds, mode: s.mode, shared: s.shared, lookup: s.lookup, bumps: s.bumps, dim: s.dim, ai: s.ai, gifs: s.gifs });

/** Hand the service the settings as they are now. */
export function push(s: LockSettings = useScrollLock.getState()): void {
  try { LokinScroll?.setConfig(JSON.stringify(serviceConfig(settingsOf(s)))); } catch { /* the next change tries again */ }
}

let started = false;
/** Keep the service's settings in step with the store: once at launch, then on every change. */
export function startScrollLock(): void {
  if (started || !canLock()) return;
  started = true;
  const sync = () => push();
  if (useScrollLock.persist.hasHydrated()) sync();
  useScrollLock.persist.onFinishHydration(sync);
  useScrollLock.subscribe(sync);
}
