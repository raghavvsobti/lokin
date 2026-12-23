import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';

import { ensureChannels } from './channels';
import type { NotifyStatus } from './types';

type Permission = NotifyStatus['permission'];

const initial: NotifyStatus = { permission: 'undetermined', exact: 'n/a', lastReconcileAt: null, problems: [], nextFire: null };

/** The live status. The engine writes it, `useNotifyStatus` reads it. */
export const useStatusStore = create<NotifyStatus>()(() => initial);

/** Merge into the live status. */
export const setStatus = (p: Partial<NotifyStatus>): void => useStatusStore.setState(p);

/** Back to the start. Used by tests. */
export const resetStatus = (): void => useStatusStore.setState(initial, true);

/** Notification permission and exact alarm state, for banners and Settings. */
export function useNotifyStatus(): NotifyStatus {
  return useStatusStore();
}

function toPermission(r: { status?: string; granted?: boolean; canAskAgain?: boolean }): Permission {
  if (r.granted) return 'granted';
  if (r.status === 'undetermined') return 'undetermined';
  return r.canAskAgain === false ? 'blocked' : 'denied';
}

/** Read the notification permission without asking. */
export async function readPermission(): Promise<Permission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

/** Read whether exact alarms are allowed. Always `n/a` off Android. */
export async function readExact(): Promise<NotifyStatus['exact']> {
  if (Platform.OS !== 'android') return 'n/a';
  return (await Notifications.getExactAlarmPermissionsAsync()).granted ? 'granted' : 'denied';
}

/** Ask for the notification permission. Creates the Android channels first, as the OS needs them. */
export async function requestNotifyPermission(): Promise<'granted' | 'denied' | 'blocked'> {
  await ensureChannels();
  const p = toPermission(await Notifications.requestPermissionsAsync());
  setStatus({ permission: p });
  return p === 'granted' || p === 'blocked' ? p : 'denied';
}

/** Open the system notification settings for Betterish. */
export async function openNotifySettings(): Promise<void> {
  await Linking.openSettings();
}

/** Open the system screen that allows exact alarms. */
export async function openExactAlarmSettings(): Promise<void> {
  await Notifications.requestExactAlarmPermissionsAsync();
  setStatus({ exact: await readExact() });
}
