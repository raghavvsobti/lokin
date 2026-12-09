import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { PingKind } from '@/lib/inbox';
import { cancel, usePings } from '@/lib/notify';
import { parseDay, type ISODay } from './dates';

/** A bill or document picked from the phone. */
export type FileRef = { uri: string; name: string; pages?: number };

export async function pickPhoto(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  return r.canceled || !r.assets?.length ? null : r.assets[0].uri;
}

export async function pickBill(): Promise<FileRef | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.length) return null;
  const a = r.assets[0];
  return { uri: a.uri, name: a.name, pages: 1 };
}

export function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

export function done() {
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** Asks for the fingerprint or screen lock before showing something private. Web and phones without a lock just pass. */
export async function unlock(prompt: string): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const ok = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
  if (!ok) return true;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: prompt });
  return r.success;
}

/**
 * One ping on a given day at 9 am (or in a minute when that day has passed).
 * Respects the Pings switch for `kind`. Returns the id, or null on web or when off.
 */
export async function scheduleOn(kind: PingKind, title: string, body: string, day: ISODay, to: string) {
  if (Platform.OS === 'web' || !usePings.getState().on[kind]) return null;
  const at = parseDay(day);
  at.setHours(9, 0, 0, 0);
  const when = at.getTime() > Date.now() ? at : new Date(Date.now() + 60_000);
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { to, kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
    });
  } catch {
    return null;
  }
}

export { cancel };
