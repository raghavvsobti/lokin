import * as LocalAuthentication from 'expo-local-authentication';
import { router, useSegments } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform, Pressable, View } from 'react-native';

import { HERO, useTheme } from '@/theme';
import { LockScreen } from '@/ui/lock-screen';
import { PACE } from '@/ui/lock/scenes';
import { Wordmark } from '@/ui/brand';
import { T } from '@/ui/text';
import { setLockCover, setLockedState } from './lock';
import { runPendingOpen } from './notify/open';
import { registry } from './registry';
import { decideRoute } from './routes';
import { isSignedIn, setSettings, useSettings } from './settings';
import { now } from './time';

/** What a lock check found. */
/** The first word of the saved name. */
const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? '';

export type LockCheck = 'ok' | 'cancelled' | 'none';

/**
 * Ask the phone to unlock: fingerprint, face, or the phone's PIN or pattern.
 * `none` means the phone has no screen lock at all, so there is nothing to ask.
 */
export async function authenticate(prompt = 'Unlock Betterish', mode: 'any' | 'bio' = 'any'): Promise<LockCheck> {
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => LocalAuthentication.SecurityLevel.NONE);
  if (level === LocalAuthentication.SecurityLevel.NONE) return 'none';
  // `bio` asks for the fingerprint only, so the phone never jumps straight to its PIN pad.
  // The lock screen has its own "Use phone PIN instead" for the other way in.
  const bio = mode === 'bio' && level >= LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK;
  prompting += 1;
  try {
    const r = await LocalAuthentication.authenticateAsync(bio
      ? { promptMessage: prompt, disableDeviceFallback: true, cancelLabel: 'Cancel', biometricsSecurityLevel: 'weak' }
      : { promptMessage: prompt, disableDeviceFallback: false });
    return r.success ? 'ok' : 'cancelled';
  } catch {
    return 'cancelled';
  } finally {
    prompting -= 1;
  }
}

/** True when the phone has a fingerprint or face set up, not only a PIN. */
export async function hasBiometrics(): Promise<boolean> {
  const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => LocalAuthentication.SecurityLevel.NONE);
  return level >= LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK;
}

/**
 * How many system unlock sheets are open. Some Android versions send the app to `background`
 * while the sheet shows; the Gate must not count that as leaving the app, or turning app lock on
 * in Settings would lock and prompt a second time (START-Gate-10).
 */
let prompting = 0;

/**
 * Waits for the saved settings, sends a person to the screen they belong on (Login, the unfinished
 * onboarding step, Today) and covers the app until that is decided, so nothing flashes.
 * With App lock on it also covers the app at launch, in the recents switcher, and after the
 * grace time in `lockAfterSec`. It never opens when the phone has no screen lock.
 */
export function Gate({ children, lockExtra }: { children: ReactNode; /** Shown under the lock (the emergency card). */ lockExtra?: ReactNode }) {
  const { c } = useTheme();
  const settings = useSettings();
  const [hydrated, setHydrated] = useState(false);
  const [locked, setLocked] = useState(Platform.OS !== 'web');
  const [peek, setPeek] = useState(false);
  const [noLock, setNoLock] = useState(false);
  const [bio, setBio] = useState(true);
  const [asking, setAsking] = useState(false);
  // Unlocked, and the awakening is still playing over the app.
  const [opening, setOpening] = useState(false);
  const lockedNow = useRef(locked);
  const seg = useSegments();
  const busy = useRef(false);
  const left = useRef<number | null>(null);
  const segment = seg[0] ?? 'index';
  const lockOn = settings.appLock && isSignedIn(settings) && Platform.OS !== 'web';

  useEffect(() => {
    let live = true;
    registry.whenHydrated(['settings'], 2000).then((r) => {
      if (r === 'timeout') console.warn('GATE_HYDRATE_TIMEOUT');
      if (live) setHydrated(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const target = hydrated ? decideRoute(settings, segment) : null;
  useEffect(() => {
    if (target) router.replace(target as never);
  }, [target]);

  const unlock = useCallback(async (how: 'bio' | 'any' = 'bio') => {
    if (busy.current) return;
    busy.current = true;
    setAsking(true);
    try {
      const hasBio = await hasBiometrics();
      setBio(hasBio);
      const r = await authenticate('Unlock Betterish', hasBio ? how : 'any');
      if (r === 'ok') {
        setNoLock(false);
        if (lockedNow.current) setOpening(true);
        setLocked(false);
        runPendingOpen();
      } else if (r === 'none') setNoLock(true);
    } finally {
      busy.current = false;
      setAsking(false);
    }
  }, []);
  useEffect(() => { lockedNow.current = locked; }, [locked]);

  // At launch: lock on and signed in means ask once. Turning the switch on later never asks again here.
  useEffect(() => {
    if (!hydrated) return;
    if (!lockOn) return setLocked(false);
    void unlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || Platform.OS === 'web') return undefined;
    const sub = AppState.addEventListener('change', (s) => {
      if (!useSettings.getState().appLock || !isSignedIn(useSettings.getState())) return;
      if (s === 'inactive') {
        if (!busy.current && prompting === 0) setPeek(true);
      } else if (s === 'background') {
        if (!busy.current && prompting === 0 && left.current === null) left.current = now();
      } else if (s === 'active') {
        setPeek(false);
        const at = left.current;
        left.current = null;
        // Still locked from before (the prompt was cancelled): ask for the fingerprint again.
        if (at === null) { if (lockedNow.current && prompting === 0) void unlock(); return; }
        const grace = useSettings.getState().lockAfterSec * 1000;
        if (now() - at >= grace) {
          setLocked(true);
          void unlock();
        }
      }
    });
    return () => sub.remove();
  }, [hydrated, unlock]);

  const showLock = lockOn && locked;
  // While the lock covers the app, screenshots and the recents thumbnail are blocked (FLAG_SECURE),
  // so the app switcher never shows what is under the lock.
  const covered = showLock || (lockOn && peek);
  useEffect(() => {
    if (Platform.OS === 'web' || !covered) return undefined;
    void Promise.resolve(ScreenCapture.preventScreenCaptureAsync('gate')).catch(() => undefined);
    return () => { void Promise.resolve(ScreenCapture.allowScreenCaptureAsync('gate')).catch(() => undefined); };
  }, [covered]);
  useEffect(() => setLockedState(showLock), [showLock]);
  // Dialogs (every Modal) stay hidden while any of the lock shows, so none can open on top of it.
  useEffect(() => { setLockCover(covered || opening); return () => setLockCover(false); }, [covered, opening]);

  const cover = !hydrated || target !== null;
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      {hydrated ? (
        // While the lock shows, the screens stay mounted but hidden from TalkBack, so their text cannot be read under the lock.
        <View style={{ flex: 1 }} importantForAccessibility={showLock ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={showLock}>
          {children}
        </View>
      ) : null}
      {cover ? <View pointerEvents="auto" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.paper }} /> : null}
      {showLock && noLock ? (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: c.paper, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 32 }}>
          <Wordmark size={44} header />
          <T color="sub" center accessibilityLiveRegion="polite">Set up a screen lock in your phone settings to use app lock.</T>
          <Pressable onPress={() => void Linking.openSettings()} accessibilityRole="button" style={{ minHeight: 54, paddingHorizontal: 28, borderRadius: 27, backgroundColor: HERO.pop, justifyContent: 'center' }}>
            <T w={600} color="#17140f">Open settings</T>
          </Pressable>
          <Pressable onPress={() => { setSettings({ appLock: false }); setLocked(false); setNoLock(false); }} accessibilityRole="button" style={{ minHeight: 54, paddingHorizontal: 28, justifyContent: 'center' }}>
            <T w={600}>Turn off app lock</T>
          </Pressable>
        </View>
      ) : showLock || (lockOn && peek) || opening ? (
        <LockScreen name={firstName(settings.name)} bio={bio} asking={asking} onBio={() => void unlock('bio')} onPin={() => void unlock('any')}
          extra={showLock ? lockExtra : null} look={settings.lockLook} pace={PACE[settings.lockSpeed] ?? 1} opening={opening && !showLock} onOpened={() => setOpening(false)} />
      ) : null}
    </View>
  );
}
