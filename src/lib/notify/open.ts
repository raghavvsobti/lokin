import * as Notifications from 'expo-notifications';

import { markOpenedByKey } from '../inbox';
import { go } from '../routes';
import { getEnv } from './env';

type Target = { to: string; params?: Record<string, string> };

let pending: Target | null = null;

/** Forget a held open. Used by tests. */
export function resetOpenState(): void {
  pending = null;
}

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Keep only string values of a params object. */
function stringParams(v: unknown): Record<string, string> | undefined {
  const entries = Object.entries(asRecord(v)).filter((e): e is [string, string] => typeof e[1] === 'string');
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function openNow(t: Target): void {
  go(t.to, t.params);
}

/**
 * Open the screen a notification points at. An unknown route opens the Inbox.
 * While the app is locked the open waits for `runPendingOpen`. Signed out, it is dropped.
 */
export function openFromNotification(data: unknown): void {
  const d = asRecord(data);
  const env = getEnv();
  if (!env.isSignedIn()) return;
  const known = typeof d.to === 'string' && env.isRoute(d.to);
  const target: Target = known ? { to: d.to as string, params: stringParams(d.params) } : { to: 'Inbox' };
  if (typeof d.key === 'string') markOpenedByKey(d.key, typeof d.fireAt === 'number' ? d.fireAt : null);
  if (env.isLocked()) pending = target;
  else openNow(target);
}

/** Run the open that waited for unlock, once. The Gate calls this after unlock. */
export function runPendingOpen(): void {
  const t = pending;
  pending = null;
  if (t && getEnv().isSignedIn()) openNow(t);
}

/** Was the app started by tapping a notification? False when the system cannot say. */
export function launchedFromNotification(): Promise<boolean> {
  return Notifications.getLastNotificationResponseAsync().then((r) => r != null).catch(() => false);
}
