/**
 * The Private log lock. Session only, never saved. It asks the phone to unlock (fingerprint, face or the
 * phone's PIN) every time the screen opens, even with app lock off, through the same call the app lock uses.
 * Leaving the screen locks it, and so does 1 minute in the background. Web has no biometrics: a "Show" tap.
 */
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';

import { authenticate } from '@/lib/gate';
import { now, type Ms } from '@/lib/time';

/** Back in the app after this long away and the screen asks again. */
export const AWAY_MS = 60_000;

type Lock = {
  open: boolean;
  /** Set when the phone has no screen lock, so there is nothing to unlock with. */
  needsScreenLock: boolean;
  asking: boolean;
  awayAt: Ms | null;
};

export const usePrivateLock = create<Lock>(() => ({ open: false, needsScreenLock: false, asking: false, awayAt: null }));

let pending: Promise<boolean> | null = null;

/** Ask the phone to confirm, then open. One prompt at a time. Web opens at once (the tap is the gate). */
export function unlockPrivate(): Promise<boolean> {
  if (usePrivateLock.getState().open) return Promise.resolve(true);
  if (Platform.OS === 'web') {
    usePrivateLock.setState({ open: true, needsScreenLock: false });
    return Promise.resolve(true);
  }
  pending ??= (async () => {
    usePrivateLock.setState({ asking: true });
    try {
      const r = await authenticate('Open Private log', 'any');
      usePrivateLock.setState({ open: r === 'ok', needsScreenLock: r === 'none', awayAt: null });
      return r === 'ok';
    } finally {
      usePrivateLock.setState({ asking: false });
    }
  })().finally(() => {
    pending = null;
  });
  return pending;
}

/** Close it. */
export function lockPrivate(): void {
  usePrivateLock.setState({ open: false, awayAt: null });
}

/** App state changes. Exported so tests drive the same code the listener does. */
export function onPrivateAppState(state: string, at: Ms = now()): void {
  const s = usePrivateLock.getState();
  if (state === 'background') {
    if (s.awayAt === null && !s.asking) usePrivateLock.setState({ awayAt: at });
  } else if (state === 'active') {
    const away = s.awayAt;
    usePrivateLock.setState({ awayAt: null });
    if (s.open && away !== null && (at - away >= AWAY_MS || at < away)) lockPrivate();
  }
}

let screens = 0;
let sub: { remove: () => void } | null = null;
let leaving: ReturnType<typeof setTimeout> | null = null;

/** Moving from one Private log screen to the next lets go of one before it takes the other. A lock waits this long for that. */
export const HANDOVER_MS = 300;

/**
 * A Private log screen is showing. Listens to the app leaving the foreground. Returns what to call when it stops
 * showing (covered, closed): when no Private log screen is showing any more the lock closes, a moment later so a
 * move from one Private log screen to another keeps it open.
 */
export function watchPrivate(): () => void {
  if (leaving) { clearTimeout(leaving); leaving = null; }
  screens += 1;
  if (!sub) sub = AppState.addEventListener('change', (s) => onPrivateAppState(s));
  let done = false;
  return () => {
    if (done) return;
    done = true;
    screens = Math.max(0, screens - 1);
    if (screens > 0) return;
    sub?.remove();
    sub = null;
    leaving = setTimeout(() => { leaving = null; if (screens === 0) lockPrivate(); }, HANDOVER_MS);
  };
}

/** Test helper. */
export function resetPrivateLock(): void {
  pending = null;
  screens = 0;
  if (leaving) { clearTimeout(leaving); leaving = null; }
  sub?.remove();
  sub = null;
  usePrivateLock.setState({ open: false, needsScreenLock: false, asking: false, awayAt: null });
}
