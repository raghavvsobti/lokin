import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigBtn } from '@/features/auth/parts';
import { startOnThisPhone, startWithSample } from '@/features/shell/start';
import { bio, pin, unlockWays } from '@/lib/bio';
import { cloudConfigured, wakeServer } from '@/lib/cloud';
import { decideRoute } from '@/lib/routes';
import { setSettings, useSettings } from '@/lib/settings';
import { HERO, useTheme } from '@/theme';
import { Rise } from '@/features/today/Rise';
import { BrandMark, Btn, Card, Field, Icon, T, TextBtn, Wordmark } from '@/ui';
import { keyboardBehavior } from '@/ui/keyboard';
import { useBento } from '@/ui/screen';

/** Artboard: design/screens/Login.dc.html */

export default function Login() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const hasAccount = useSettings((s) => s.createdAt !== null || s.onboarded);
  const [step, setStep] = useState<'start' | 'name'>('start');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string>();
  const busy = useRef(false);

  const begin = () => {
    if (busy.current) return;
    const err = startOnThisPhone(name);
    if (err) return setMsg(err);
    busy.current = true;
    router.replace('/Onboard');
  };

  const sample = () => {
    const err = startWithSample();
    if (err) return setMsg(err);
    router.replace('/');
  };

  const enter = () => {
    setSettings({ mode: 'local' });
    // Same table as the Gate: Today, or the onboarding step that was left unfinished.
    router.replace((decideRoute(useSettings.getState(), 'index') ?? '/') as never);
  };

  const unlock = async () => {
    setMsg(undefined);
    if (busy.current) return;
    if (Platform.OS === 'web') return enter();
    busy.current = true;
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) return setMsg(`Set up ${unlockWays()} in your phone settings first.`);
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Betterish', cancelLabel: 'Cancel', disableDeviceFallback: false });
      if (r.success) return enter();
      if (r.error === 'lockout') setMsg('Too many tries. Try again in 30 seconds.');
    } finally {
      busy.current = false;
    }
  };

  const web = Platform.OS === 'web';
  // The web offers sign in first, so get the server up while you look at the page.
  useEffect(() => { if (web) wakeServer(); }, [web]);
  const wide = useBento();
  const { width } = useWindowDimensions();
  // Keep the name field and Continue in view when the keyboard opens.
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);

  const actions = (
        <Rise i={2} style={{ gap: 12 }}>
          {hasAccount ? (
            <BigBtn label={Platform.OS === 'web' ? 'Open Betterish' : `Unlock with ${bio()}`} onPress={unlock} icon={<Icon name="finger" size={22} color={c.onink} />} />
          ) : step === 'name' ? (
            <>
              <Card padH={20} padV={16} style={{ gap: 6 }}>
                <T size={18} lh={24} w={600}>What do we call you?</T>
                <Field value={name} onChangeText={(s) => { setName(s); setMsg(undefined); }} accessibilityLabel="Name" autoComplete="name" textContentType="name" placeholder="Your name" autoFocus
                  returnKeyType="done" blurOnSubmit onSubmitEditing={begin} />
              </Card>
              <BigBtn label="Continue" onPress={begin} />
            </>
          ) : (
            <>
              {web && cloudConfigured() ? (
                <>
                  <BigBtn label="Sign in" onPress={() => router.push('/SignIn')} />
                  <Btn label="Use it here without an account" kind="s" onPress={() => setStep('name')} />
                </>
              ) : (
                <>
                  <BigBtn label="Start on this phone" onPress={() => setStep('name')} />
                  {cloudConfigured() ? <Btn label="Sign in or create an account" kind="s" onPress={() => router.push('/SignIn')} /> : null}
                </>
              )}
              <TextBtn label="Try with sample data" onPress={sample} />
            </>
          )}
          {msg ? <T size={14} lh={19} color="danger" center accessibilityLiveRegion="polite">{msg}</T> : null}
          <T size={14} lh={19} color="sub" center style={{ marginTop: 8 }}>{web ? (cloudConfigured() ? 'Sign in to see what you saved on your phone.' : 'Your data stays in this browser.') : cloudConfigured() ? 'No account needed. Sign in to sync with the web.' : 'Your data stays on this phone.'}</T>
        </Rise>
  );

  if (wide) {
    return (
      <View testID="login-wide" style={{ flex: 1, flexDirection: 'row', backgroundColor: c.paper }}>
        <View style={{ flex: 1.1, minWidth: 0, backgroundColor: HERO.butter, justifyContent: 'center', padding: 64, borderRightWidth: 2, borderRightColor: '#17140f' }}>
          <View style={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
            <Rise i={0}>
              <View accessible accessibilityRole="image" accessibilityLabel="Flick" style={{ alignSelf: 'flex-start' }}>
                <BrandMark size={190} />
              </View>
            </Rise>
            <Rise i={1}>
              <Wordmark size={112} header color="#17140f" style={{ marginTop: 32 }} />
              <T size={28} lh={36} w={600} color="#17140f" style={{ marginTop: 12 }}>Your whole life, a little better. Ish.</T>
              <T size={18} lh={26} color="#17140f" style={{ marginTop: 12, opacity: 0.8 }}>Habits, birthdays, water, meds, notes and reminders, in one place.</T>
            </Rise>
          </View>
        </View>
        <ScrollView style={{ flex: 1, minWidth: 0 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 440 }}>{actions}</View>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.paper }} behavior={keyboardBehavior()}>
      <ScrollView ref={scroll} contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + (web ? 64 : step === 'start' ? 176 : 48), paddingHorizontal: 28, paddingBottom: insets.bottom + 48, width: '100%', maxWidth: 520, alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Rise i={0}>
          <View accessible accessibilityRole="image" accessibilityLabel="Flick" style={{ alignSelf: 'flex-start' }}>
            <BrandMark size={112} tile />
          </View>
        </Rise>
        <Rise i={1}>
          <Wordmark size={Math.min(92, (Math.min(width, 520) - 56) / 3.84)} header style={{ marginTop: 24 }} />
          <T size={22} lh={29} color="sub" style={{ marginTop: 8 }}>{'Your whole life, a little better.\u00a0Ish.'}</T>
          <T size={16} lh={22} color="sub" style={{ marginTop: 10 }}>Habits, birthdays, water, meds, notes and reminders, in one place.</T>
        </Rise>
        {wide ? null : <View style={{ flex: 1, minHeight: 32 }} />}
        {wide ? null : actions}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
