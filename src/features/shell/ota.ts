import { AppState, Platform } from 'react-native';

/**
 * Over-the-air updates. On launch and each time the app comes back to the front, ask for a newer
 * JavaScript update for this exact APK. A downloaded one goes live the next time the app comes to
 * the front, so a screen never swaps out under someone's thumb. Web and dev builds skip all of this.
 */
let ready = false;
let busy = false;

async function check(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    // Loaded here so web and tests never touch the native module.
    const Updates = await import('expo-updates');
    if (!Updates.isEnabled) return;
    const found = await Updates.checkForUpdateAsync();
    if (!found.isAvailable) return;
    const got = await Updates.fetchUpdateAsync();
    if (got.isNew) ready = true;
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
    const Updates = await import('expo-updates');
    await Updates.reloadAsync();
  } catch { /* stays on the running version */ }
}

if (Platform.OS !== 'web' && typeof jest === 'undefined' && !__DEV__) {
  void check();
  AppState.addEventListener('change', (s) => {
    if (s !== 'active') return;
    if (ready) void apply();
    else void check();
  });
}
