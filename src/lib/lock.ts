import { useSyncExternalStore } from 'react';

/** Whether the app lock currently hides the app. The Gate writes it, the notify engine reads it. */
let locked = false;

/** True while the lock overlay covers the app. */
export function isLocked(): boolean {
  return locked;
}

/** Called by the Gate only. */
export function setLockedState(v: boolean): void {
  locked = v;
}

/** Whether anything of the lock (the cover, the recents peek or the unlock awakening) is on screen. */
let covered = false;
const subs = new Set<() => void>();

/** Called by the Gate only. */
export function setLockCover(v: boolean): void {
  if (covered === v) return;
  covered = v;
  subs.forEach((f) => f());
}

export function isLockCovered(): boolean {
  return covered;
}

/**
 * True while the lock is on screen. A Modal draws in its own window above the app, so above the lock
 * too: every Modal hides while this is true, then comes back as it was.
 */
export function useLockCover(): boolean {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => covered, () => covered);
}
