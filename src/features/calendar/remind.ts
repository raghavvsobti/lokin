import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { cancel, scheduleDaily, usePings } from '@/lib/notify';
import { fromIso, timeLabel } from './dates';

/** Calendar pings use the Squad kind on the Pings screen (plans with your people). */
const KIND = 'squad' as const;

/**
 * Schedule a reminder. Daily repeats go through `scheduleDaily`; anything
 * else is one ping at an exact moment. Returns the notification id or null
 * (web, ping kind off, or the moment has passed).
 */
export async function remindAt(dayIso: string, minutes: number, title: string, body: string, to: string, daily = false) {
  if (daily) return scheduleDaily(KIND, title, body, timeLabel(minutes), to);
  if (Platform.OS === 'web' || !usePings.getState().on[KIND]) return null;
  const at = fromIso(dayIso);
  at.setMinutes(minutes);
  if (at.getTime() <= Date.now()) return null;
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data: { to, kind: KIND } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
}

export async function cancelAll(ids: (string | null | undefined)[]) {
  await Promise.all(ids.map((id) => cancel(id).catch(() => {})));
}
