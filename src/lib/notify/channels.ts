import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { ChannelId } from './kinds';
import { channelIdOf } from './triggers';

const I = Notifications.AndroidImportance;
const V = Notifications.AndroidNotificationVisibility;

type Spec = { name: string; importance: Notifications.AndroidImportance; vibrate: boolean; bypassDnd?: boolean; visibility: Notifications.AndroidNotificationVisibility; sound: boolean };

const SPECS: Record<ChannelId, Spec> = {
  alarm: { name: 'Alarms', importance: I.MAX, vibrate: true, bypassDnd: false, visibility: V.PUBLIC, sound: true },
  alarm_novib: { name: 'Alarms without vibration', importance: I.MAX, vibrate: false, visibility: V.PUBLIC, sound: true },
  reminder: { name: 'Reminders', importance: I.HIGH, vibrate: true, visibility: V.PUBLIC, sound: true },
  silent: { name: 'Quiet nudges', importance: I.LOW, vibrate: false, visibility: V.PUBLIC, sound: false },
  medicine: { name: 'Medicine and wishes', importance: I.MAX, vibrate: true, visibility: V.PUBLIC, sound: true },
  digest: { name: 'Summaries', importance: I.DEFAULT, vibrate: false, visibility: V.PUBLIC, sound: true },
};

let ready: Promise<void> | null = null;

/** Create the six Android channels once (D15). A no-op elsewhere. */
export function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return Promise.resolve();
  ready ??= Promise.all(
    (Object.keys(SPECS) as ChannelId[]).map((id) => {
      const s = SPECS[id];
      return Notifications.setNotificationChannelAsync(channelIdOf(id), {
        name: s.name,
        importance: s.importance,
        enableVibrate: s.vibrate,
        vibrationPattern: s.vibrate ? [0, 250, 250, 250] : undefined,
        lockscreenVisibility: s.visibility,
        sound: s.sound ? 'default' : null,
      });
    }),
  ).then(
    () => undefined,
    (e: unknown) => {
      ready = null; // try again on the next call instead of caching the failure
      throw e;
    },
  );
  return ready;
}
