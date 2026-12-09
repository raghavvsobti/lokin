import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { askPermission } from '@/lib/notify';
import type { Perm } from './store';

export const PERMS: { key: Perm; title: string; sub: string }[] = [
  { key: 'notifications', title: 'Notifications', sub: 'Routine, medicine and wishes' },
  { key: 'exactAlarms', title: 'Exact alarms', sub: 'For 12:00 am sharp' },
  { key: 'battery', title: 'Ignore battery saver', sub: 'So reminders arrive on time' },
  { key: 'contacts', title: 'Contacts', sub: 'Pick people to import' },
  { key: 'location', title: 'Location', sub: 'Only while you share' },
  { key: 'usage', title: 'App usage', sub: 'For screen time' },
];

const android = Platform.OS === 'android';

async function openAndroidSettings(action: string) {
  try {
    await Linking.sendIntent(action);
  } catch {
    await Linking.openSettings().catch(() => {});
  }
  return true;
}

/**
 * Ask the phone for one permission. Returns whether the switch should stay on.
 * Battery saver and app usage have no prompt on Android: they open the system page.
 * Contacts is a saved choice only: expo-contacts is not in this build yet.
 */
export async function request(k: Perm): Promise<boolean> {
  try {
    switch (k) {
      case 'notifications':
        return Platform.OS === 'web' ? true : await askPermission();
      case 'exactAlarms':
        return android ? (await Notifications.requestExactAlarmPermissionsAsync()).granted : true;
      case 'battery':
        return android ? openAndroidSettings('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS') : true;
      case 'location':
        return (await Location.requestForegroundPermissionsAsync()).granted;
      case 'usage':
        return android ? openAndroidSettings('android.settings.USAGE_ACCESS_SETTINGS') : true;
      case 'contacts':
        return true;
    }
  } catch {
    // e.g. SCHEDULE_EXACT_ALARM not declared in this build
    return false;
  }
}
