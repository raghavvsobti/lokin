import { AppState, Linking, Platform } from 'react-native';
import { create } from 'zustand';

/**
 * Over-the-air updates, plus the "Check for updates" row in Settings. On launch and each time the
 * app comes back to the front, ask for a newer JavaScript update for this exact APK; a downloaded
 * one goes live the next time the app comes to the front, so a screen never swaps out under
 * someone's thumb. The Settings row additionally offers the latest APK release when no OTA update
 * covers this phone's native code (a new native module, permission, or similar needs a new APK).
 * Web and dev builds skip all of this.
 */

const REPO = 'raghavvsobti/lokin';

export type UpdateStatus = 'idle' | 'checking' | 'ota-ready' | 'apk-ready' | 'up-to-date' | 'error';
export type UpdateState = { status: UpdateStatus; apkUrl: string | null };

/** For the Settings row: what the last check found, and what tapping it again would do. */
export const useUpdate = create<UpdateState>(() => ({ status: 'idle', apkUrl: null }));

type ExpoUpdates = typeof import('expo-updates');
// Loaded lazily, so web and tests never touch the native module.
const updates = (): ExpoUpdates => require('expo-updates') as ExpoUpdates;

let ready = false;
let busy = false;

/** True when expo-updates found and downloaded a newer JS bundle for this native build. */
async function tryOta(): Promise<boolean> {
  const Updates = updates();
  if (!Updates.isEnabled) return false;
  const found = await Updates.checkForUpdateAsync();
  if (!found.isAvailable) return false;
  const got = await Updates.fetchUpdateAsync();
  return got.isNew;
}

/** A release this long after the app was installed is a newer build. The gap covers the download and install of that same release. */
const NEWER_BY_MS = 15 * 60_000;

type Release = { tag_name: string; html_url: string; published_at: string };

/**
 * The GitHub release page for a newer Android build than the one installed, or null. "Newer" is a
 * release published after this app was last installed or updated on the phone. That time comes
 * from Android itself, so an over-the-air update cannot change it.
 */
async function latestApk(): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  let installed: number;
  try {
    const app = require('expo-application') as typeof import('expo-application');
    installed = (await app.getLastUpdateTimeAsync()).getTime();
  } catch {
    return null; // a dev build or Expo Go has no install of its own to compare
  }
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases`);
  if (!res.ok) throw new Error(`github releases: ${res.status}`);
  const releases = (await res.json()) as Release[];
  const apk = releases.find((r) => r.tag_name.startsWith('apk-'));
  if (!apk) return null;
  return Date.parse(apk.published_at) > installed + NEWER_BY_MS ? apk.html_url : null;
}

/** Background check: silent, run on launch and whenever the app returns to the front. */
async function check(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    if (await tryOta()) {
      ready = true;
      useUpdate.setState({ status: 'ota-ready', apkUrl: null });
    }
  } catch {
    // Offline or no update server: try again next time.
  } finally {
    busy = false;
  }
}

async function apply(): Promise<void> {
  if (!ready) return;
  ready = false;
  try {
    await updates().reloadAsync();
  } catch { /* stays on the running version */ }
}

/** The Settings row's first tap: an OTA update if one is ready, else (Android) a newer APK release. */
export async function checkForUpdate(): Promise<void> {
  if (Platform.OS === 'web') return;
  useUpdate.setState({ status: 'checking', apkUrl: null });
  try {
    if (await tryOta()) {
      ready = true;
      useUpdate.setState({ status: 'ota-ready', apkUrl: null });
      return;
    }
  } catch {
    // Offline, or expo-updates is disabled (a dev build): fall through to the APK check.
  }
  try {
    const url = await latestApk();
    if (url) {
      useUpdate.setState({ status: 'apk-ready', apkUrl: url });
      return;
    }
  } catch {
    useUpdate.setState({ status: 'error', apkUrl: null });
    return;
  }
  useUpdate.setState({ status: 'up-to-date', apkUrl: null });
}

/** The Settings row's second tap: installs whatever `checkForUpdate` found. */
export async function applyUpdate(): Promise<void> {
  const { status, apkUrl } = useUpdate.getState();
  if (status === 'ota-ready') {
    await apply();
    return;
  }
  if (status === 'apk-ready' && apkUrl) await Linking.openURL(apkUrl).catch(() => undefined);
}

if (Platform.OS !== 'web' && typeof jest === 'undefined' && !__DEV__) {
  void check();
  AppState.addEventListener('change', (s) => {
    if (s !== 'active') return;
    if (ready) void apply();
    else void check();
  });
}
