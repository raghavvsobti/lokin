import * as LocalAuthentication from 'expo-local-authentication';
import { router, useSegments } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';

import { HERO, useTheme } from '@/theme';
import { T } from '@/ui/text';
import { useSettings } from './settings';

/** Screens reachable before sign-in. */
const OPEN = ['Login', 'Setup', 'Passphrase'];

/**
 * Sends a signed-out user to Login, and asks for the fingerprint when App lock
 * is on: at launch and whenever the app comes back from the background.
 */
export function Gate({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const signedIn = useSettings((s) => s.signedIn);
  const appLock = useSettings((s) => s.appLock);
  const [hydrated, setHydrated] = useState(useSettings.persist.hasHydrated());
  const [locked, setLocked] = useState(Platform.OS !== 'web');
  const seg = useSegments();
  const busy = useRef(false);

  useEffect(() => useSettings.persist.onFinishHydration(() => setHydrated(true)), []);

  useEffect(() => {
    if (!hydrated) return;
    if (!signedIn && !OPEN.includes(seg[0] ?? '')) router.replace('/Login');
  }, [hydrated, signedIn, seg]);

  const unlock = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const has = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      if (!has) return setLocked(false);
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock lokin' });
      if (r.success) setLocked(false);
    } finally {
      busy.current = false;
    }
  };

  useEffect(() => {
    if (!hydrated) return;
    if (!appLock || !signedIn || Platform.OS === 'web') return setLocked(false);
    unlock();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') setLocked(true);
      if (s === 'active') unlock();
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, appLock, signedIn]);

  if (!hydrated) return null;
  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked && appLock && signedIn ? (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: c.paper, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 32 }}>
          <T size={38} lh={40} w={800} title>lokin</T>
          <T color="sub" center>Locked. Use your fingerprint to open.</T>
          <Pressable onPress={unlock} accessibilityRole="button" style={{ minHeight: 54, paddingHorizontal: 28, borderRadius: 27, backgroundColor: HERO.lime, justifyContent: 'center' }}>
            <T w={600} color="#1d1d1f">Unlock</T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
