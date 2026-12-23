import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

import { openExactAlarmSettings, requestNotifyPermission } from '@/lib/notify';
import { readExact, readPermission } from '@/lib/notify/permissions';
import { now } from '@/lib/time';
import { BetterishFocus } from '../../../modules/betterish-focus/src';
import type { Perm } from './store';

/** One row of the permissions screen. `os` rows have a real system state. The others only open phone settings. */
export type PermRow = { key: Perm; title: string; sub: string; os: boolean };

/** P1 rows. Contacts is left out until it does something (P3). */
export const PERMS: readonly PermRow[] = [
  { key: 'notifications', title: 'Notifications', sub: 'Routine, medicine and wishes', os: true },
  { key: 'exactAlarms', title: 'Exact alarms', sub: 'For 12:00 am sharp', os: true },
  { key: 'battery', title: 'Ignore battery saver', sub: 'So reminders arrive on time', os: true },
  { key: 'location', title: 'Location', sub: 'Only while you share', os: true },
  { key: 'usage', title: 'App usage', sub: 'Opens phone settings', os: false },
];

/** Android only: exact alarms, battery saver and usage access have no iPhone twin. */
const ANDROID_ONLY: readonly Perm[] = ['exactAlarms', 'battery', 'usage'];

/** The rows this phone can act on. iPhone keeps its own rules for power and alarms, so those rows stay off it. */
export const permsFor = (os: string = Platform.OS): readonly PermRow[] => (os === 'android' ? PERMS : PERMS.filter((p) => !ANDROID_ONLY.includes(p.key)));

export type PermStatus = 'granted' | 'denied' | 'blocked' | 'unknown';
export type PermState = { key: Perm; status: PermStatus; checkedAt: number };

const android = () => Platform.OS === 'android';

/** Battery saver state, read from the phone. Unknown off Android or in a build without the module. */
export function readBattery(): PermStatus {
  if (!android() || !BetterishFocus?.isIgnoringBattery) return 'unknown';
  try { return BetterishFocus.isIgnoringBattery() ? 'granted' : 'denied'; } catch { return 'unknown'; }
}

/** Ask the phone what is allowed right now. Nothing is read from a saved store. */
export async function readPerms(at: number = now()): Promise<Record<Perm, PermState>> {
  const state = (key: Perm, status: PermStatus): PermState => ({ key, status, checkedAt: at });
  const n = await readPermission().catch(() => 'undetermined' as const);
  const exact = await readExact().catch(() => 'n/a' as const);
  const loc = await Location.getForegroundPermissionsAsync().catch(() => null);
  return {
    notifications: state('notifications', n === 'granted' ? 'granted' : n === 'blocked' ? 'blocked' : 'denied'),
    exactAlarms: state('exactAlarms', exact === 'granted' || exact === 'n/a' ? (android() ? 'granted' : 'unknown') : 'denied'),
    battery: state('battery', readBattery()),
    contacts: state('contacts', 'unknown'),
    location: state('location', !loc ? 'unknown' : loc.granted ? 'granted' : loc.canAskAgain === false ? 'blocked' : 'denied'),
    usage: state('usage', 'unknown'),
  };
}

async function openAndroidSettings(action: string): Promise<void> {
  try {
    await Linking.sendIntent(action);
  } catch {
    await Linking.openSettings().catch(() => undefined);
  }
}

/** Ask for one permission. Returns the status it ended in. Throws when the request itself fails. */
export async function request(k: Perm): Promise<PermStatus> {
  switch (k) {
    case 'notifications':
      return (await requestNotifyPermission()) === 'granted' ? 'granted' : (await readPermission()) === 'blocked' ? 'blocked' : 'denied';
    case 'exactAlarms':
      await openExactAlarmSettings();
      return (await readExact()) === 'denied' ? 'denied' : 'granted';
    case 'location': {
      const r = await Location.requestForegroundPermissionsAsync();
      return r.granted ? 'granted' : r.canAskAgain === false ? 'blocked' : 'denied';
    }
    case 'battery':
      if (android() && BetterishFocus?.requestIgnoreBattery) { try { BetterishFocus.requestIgnoreBattery(); } catch { await openAndroidSettings('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'); } }
      else if (android()) await openAndroidSettings('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
      else await Linking.openSettings();
      return readBattery();
    case 'usage':
      if (android()) await openAndroidSettings('android.settings.USAGE_ACCESS_SETTINGS');
      else await Linking.openSettings();
      return 'unknown';
    case 'contacts':
      return 'unknown';
  }
}

/** Open the phone's settings page for Betterish. */
export function openPhoneSettings(): Promise<void> {
  return Linking.openSettings().catch(() => undefined);
}
