import * as Application from 'expo-application';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { BetterishRing, type PhoneSound } from '../../../modules/betterish-ring/src';
import { ensureChannels } from './channels';
import type { ChannelId } from './kinds';
import { nativeRing } from './ring';
import { channelIdOf } from './triggers';

/** The two channels Betterish's own ringer makes the first time an alarm rings (modules/betterish-ring, Rings.kt). */
const RING = { vibrate: 'lokin-ring-v1', still: 'lokin-ring-novib-v1' } as const;

/** Android keeps one sound per kind of ping, and its own page has every ringtone on the phone. */
export const canPickSound = Platform.OS === 'android';

export type { PhoneSound };

/** True when each alarm and reminder can have its own sound: an Android build with the sound list. */
export const ownSounds = Platform.OS === 'android' && !!BetterishRing?.sounds;

/** Every sound on the phone. Empty when it cannot be read. */
export async function listSounds(): Promise<PhoneSound[]> {
  try { return JSON.parse((await BetterishRing?.sounds?.()) ?? '[]') as PhoneSound[]; } catch { return []; }
}

export function previewSound(uri: string, alarm: boolean): void {
  try { BetterishRing?.preview?.(uri, alarm); } catch { /* a sound that will not play stays quiet */ }
}
export function stopPreview(): void {
  try { BetterishRing?.stopPreview?.(); } catch { /* nothing was playing */ }
}

/** Channels already made, so a plan with many pings asks Android once per sound. A sound not found is asked again. */
const made = new Map<string, string>();
export function soundChannel(uri: string, name: string): string | null {
  const key = `${uri}|${name}`;
  const known = made.get(key);
  if (known) return known;
  try {
    const id = BetterishRing?.noteChannel?.(uri, name) ?? null;
    if (id) made.set(key, id);
    return id;
  } catch { return null; }
}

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
