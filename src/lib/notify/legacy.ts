import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PingKind } from '../inbox';
import { ensureChannels } from './channels';
import { getEnv } from './env';
import { requestNotifyPermission } from './permissions';
import { usePings } from './pings';

/**
 * Deprecated entry points of the old `notify.ts`. Screens and features still
 * call them. They schedule outside the engine (no ledger, no quiet hours, no
 * Inbox backfill) until each feature registers a planner. `cancelAll` still
 * removes what they schedule, and the engine's budget counts it.
 */

/** @deprecated Use `requestNotifyPermission`. */
export async function askPermission(): Promise<boolean> {
  await ensureChannels();
  return (await requestNotifyPermission()) === 'granted';
}

/** @deprecated Planners give times as minutes after midnight. Parse '6:30 am' or '22:00' into hour and minute. */
export function parseTime(t: string): { hour: number; minute: number } {
  const m = t.trim().toLowerCase().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/);
  if (!m) return { hour: 9, minute: 0 };
  let h = Number(m[1]);
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return { hour: h, minute: Number(m[2]) };
}

/**
 * @deprecated Register a planner instead. Schedules a daily ping at a time like
 * '10:00 pm'. `to` is the artboard the notification opens. Returns the id, or
 * null when that kind is off.
 */
export async function scheduleDaily(kind: PingKind, title: string, body: string, time: string, to: string): Promise<string | null> {
  if (!usePings.getState().on[kind] || getEnv().demo()) return null;
  if (Platform.OS === 'web') return null;
  const { hour, minute } = parseTime(time);
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data: { to, kind } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
}

/** @deprecated The engine cancels what planners stop asking for. */
export async function cancel(id: string | null | undefined): Promise<void> {
  if (id && Platform.OS !== 'web') await Notifications.cancelScheduledNotificationAsync(id);
}
