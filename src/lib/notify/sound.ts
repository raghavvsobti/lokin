import * as Application from 'expo-application';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { ensureChannels } from './channels';
import type { ChannelId } from './kinds';
import { nativeRing } from './ring';
import { channelIdOf } from './triggers';

/** The two channels Betterish's own ringer makes the first time an alarm rings (modules/betterish-ring, Rings.kt). */
const RING = { vibrate: 'lokin-ring-v1', still: 'lokin-ring-novib-v1' } as const;

/** Android keeps one sound per kind of ping, and its own page has every ringtone on the phone. */
export const canPickSound = Platform.OS === 'android';

/**
 * Open the phone's sound page for alarms or notifications. `ring-first` means the alarm has never rung
 * on this phone, so Android has nothing to set yet: ring a test once and ask again.
 */
export async function pickSound(what: 'alarm' | 'notification', vibrate = true): Promise<'opened' | 'ring-first' | 'failed'> {
  if (!canPickSound) return 'failed';
  try {
    await ensureChannels();
    const own = what === 'alarm' && nativeRing;
    const id = own ? RING[vibrate ? 'vibrate' : 'still'] : channelIdOf((what === 'notification' ? 'reminder' : vibrate ? 'alarm' : 'alarm_novib') satisfies ChannelId);
    if (own && !(await Notifications.getNotificationChannelAsync(id))) return 'ring-first';
    await Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: Application.applicationId ?? 'app.lokin' },
      { key: 'android.provider.extra.CHANNEL_ID', value: id },
    ]);
    return 'opened';
  } catch {
    return 'failed';
  }
}
