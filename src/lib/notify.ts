import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PingKind } from './inbox';
import { persisted } from './store';

/** On or off per kind. Edited on the Pings screen. */
type Pings = { on: Record<PingKind, boolean>; toggle: (k: PingKind) => void };

export const usePings = persisted<Pings>('pings', (set) => ({
  on: { manifest: true, wish: true, medicine: true, water: true, streak: true, refill: true, sip: true, recap: true, squad: true, cards: false },
  toggle: (k) => set((s) => ({ on: { ...s.on, [k]: !s.on[k] } })),
}));

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
});

export async function askPermission() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'lokin', importance: Notifications.AndroidImportance.HIGH });
  }
  const s = await Notifications.requestPermissionsAsync();
  return s.granted;
}

/** Parse '6:30 am' or '22:00' into hour and minute. */
export function parseTime(t: string): { hour: number; minute: number } {
  const m = t.trim().toLowerCase().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/);
  if (!m) return { hour: 9, minute: 0 };
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return { hour: h, minute: min };
}

/**
 * Schedule a daily ping at a time like '10:00 pm'. `to` is the artboard name
 * the notification opens. Returns the id, or null when that kind is off.
 */
export async function scheduleDaily(kind: PingKind, title: string, body: string, time: string, to: string) {
  if (!usePings.getState().on[kind]) return null;
  if (Platform.OS === 'web') return null;
  const { hour, minute } = parseTime(time);
  return Notifications.scheduleNotificationAsync({
    content: { title, body, data: { to, kind } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
}

export async function cancel(id: string | null | undefined) {
  if (id && Platform.OS !== 'web') await Notifications.cancelScheduledNotificationAsync(id);
}
