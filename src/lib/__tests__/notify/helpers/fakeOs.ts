/** A fake `expo-notifications` OS for the notify tests. Loaded by `jest.mock` factories. */
type Req = { identifier: string; content: Record<string, unknown>; trigger: Record<string, unknown> };
type Listener = (n: unknown) => void;

export const os = {
  scheduled: new Map<string, Req>(),
  scheduleCalls: [] as Req[],
  cancelCalls: [] as string[],
  failSchedule: false,
  /** Ids the OS refuses to cancel. */
  failCancel: null as null | ((id: string) => boolean),
  permission: { status: 'granted', granted: true, canAskAgain: true } as { status: string; granted: boolean; canAskAgain: boolean },
  exactGranted: true,
  channels: [] as string[],
  presented: [] as unknown[],
  lastResponse: null as unknown,
  handler: null as null | { handleNotification: (n: unknown) => Promise<Record<string, unknown>> },
  received: [] as Listener[],
  responses: [] as Listener[],
};

/** Back to a clean granted OS. */
export function resetOs(): void {
  os.scheduled.clear();
  os.scheduleCalls.length = 0;
  os.cancelCalls.length = 0;
  os.failSchedule = false;
  os.failCancel = null;
  os.permission = { status: 'granted', granted: true, canAskAgain: true };
  os.exactGranted = true;
  os.channels.length = 0;
  os.presented = [];
  os.lastResponse = null;
  os.handler = null;
  os.received.length = 0;
  os.responses.length = 0;
}

export const notificationsMock = {
  scheduleNotificationAsync: jest.fn(async (r: Req) => {
    if (os.failSchedule) throw new Error('boom medicine secret');
    os.scheduleCalls.push(r);
    os.scheduled.set(r.identifier, r);
    return r.identifier;
  }),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    if (os.failCancel?.(id)) throw new Error('cancel refused');
    os.cancelCalls.push(id);
    os.scheduled.delete(id);
  }),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    os.cancelCalls.push(...os.scheduled.keys());
    os.scheduled.clear();
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...os.scheduled.values()]),
  getPermissionsAsync: jest.fn(async () => os.permission),
  requestPermissionsAsync: jest.fn(async () => os.permission),
  getExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: os.exactGranted, status: os.exactGranted ? 'granted' : 'denied', canAskAgain: true })),
  requestExactAlarmPermissionsAsync: jest.fn(async () => ({ granted: os.exactGranted, status: 'granted', canAskAgain: true })),
  setNotificationChannelAsync: jest.fn(async (id: string) => {
    os.channels.push(id);
    return null;
  }),
  setNotificationHandler: jest.fn((h: typeof os.handler) => {
    os.handler = h;
  }),
  addNotificationReceivedListener: jest.fn((cb: Listener) => {
    os.received.push(cb);
    return { remove: jest.fn() };
  }),
  addNotificationResponseReceivedListener: jest.fn((cb: Listener) => {
    os.responses.push(cb);
    return { remove: jest.fn() };
  }),
  getLastNotificationResponseAsync: jest.fn(async () => os.lastResponse),
  setBadgeCountAsync: jest.fn(async (_n: number) => true),
  getPresentedNotificationsAsync: jest.fn(async () => os.presented),
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly', DATE: 'date', TIME_INTERVAL: 'timeInterval', CALENDAR: 'calendar' },
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1 },
  AndroidNotificationVisibility: { UNKNOWN: 0, PUBLIC: 1, PRIVATE: 2, SECRET: 3 },
};
