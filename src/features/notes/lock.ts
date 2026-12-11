import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

import type { Id } from '@/lib/id';
import { now, type Ms } from '@/lib/time';

/** Locked notes opened since the app started. In memory only: a restart locks every note again. */
export const unlocked = new Set<Id>();

/** An unlocked note locks again after the app has been away this long. */
export const RELOCK_MS = 30_000;

let leftAt: Ms | null = null;

/** Tell the lock the app went to the background or came back. Returns true when notes were locked again. */
export function appStateChanged(state: string, at: Ms = now()): boolean {
  if (state === 'background' || state === 'inactive') {
    leftAt ??= at;
    return false;
  }
  const away = leftAt === null ? 0 : at - leftAt;
  leftAt = null;
  // A clock set back while away gives a negative gap: lock rather than stay open.
  if (state === 'active' && (away > RELOCK_MS || away < 0) && unlocked.size > 0) {
    unlocked.clear();
    return true;
  }
  return false;
}

/** True when the phone has a screen lock (PIN, pattern, password or biometrics). The web has none to ask. */
export async function hasDeviceLock(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/**
 * Ask the phone to unlock: fingerprint, face or PIN. A phone whose screen lock was removed after the note was locked
 * opens it without a prompt, so the text is never trapped. The editor warns about it.
 */
export async function unlock(reason = 'Open locked note'): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  if (!(await hasDeviceLock())) return true;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason });
  return r.success;
}

export const NO_LOCK = 'Set a screen lock on your phone first.';
