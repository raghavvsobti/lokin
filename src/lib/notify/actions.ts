import * as Notifications from 'expo-notifications';

/**
 * Buttons on a notification. A feature registers what a button does (Medicine: "Taken" logs the dose).
 * The button also opens Betterish, so the tap always lands somewhere you can undo it.
 */
type Handler = (data: { key?: string; params?: Record<string, string> }) => void;

const handlers = new Map<string, Handler>();
let ready: Promise<void> | null = null;

const BUTTONS: Record<string, { id: string; title: string }[]> = {
  medicine: [{ id: 'taken', title: 'Taken' }],
};

/** Run `fn` when the `action` button of a `category` notification is tapped. */
export function onNotifyAction(category: string, action: string, fn: Handler): void {
  handlers.set(`${category}:${action}`, fn);
}

/** Tell the system about the buttons. Safe to call often. */
export function ensureActions(): Promise<void> {
  // Buttons are a nice extra: a phone or test setup without them still schedules every ping.
  if (typeof Notifications.setNotificationCategoryAsync !== 'function') return Promise.resolve();
  ready ??= Promise.all(Object.entries(BUTTONS).map(([cat, list]) =>
    Promise.resolve().then(() => Notifications.setNotificationCategoryAsync(cat, list.map((b) => ({ identifier: b.id, buttonTitle: b.title, options: { opensAppToForeground: true } })))),
  )).then(() => undefined, () => { ready = null; });
  return ready;
}

/** A button was tapped. Returns true when a handler ran. */
export function runAction(category: string | undefined, action: string, data: unknown): boolean {
  if (!category || action === Notifications.DEFAULT_ACTION_IDENTIFIER) return false;
  const fn = handlers.get(`${category}:${action}`);
  if (!fn) return false;
  const d = (data && typeof data === 'object' ? data : {}) as { key?: string; params?: Record<string, string> };
  try { fn(d); } catch { console.warn('NOTIFY_ACTION_FAIL', category); }
  return true;
}

export const resetActions = (): void => { ready = null; };
