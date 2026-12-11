import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigBtn } from '@/features/auth/parts';
import { startOnThisPhone, startWithSample } from '@/features/shell/start';
import { decideRoute } from '@/lib/routes';
import { setSettings, useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Rise } from '@/features/today/Rise';
import { Art, Card, Field, Icon, T, TextBtn } from '@/ui';
import { keyboardBehavior } from '@/ui/keyboard';
import { SandText } from '@/ui/sand-text';

/** Artboard: design/screens/Login.dc.html */

const MARK = '<rect width="96" height="96" rx="28" fill="#ff5c39"/><g transform="translate(16 12) scale(1.300)"><path d="M25 2c2 10 17 17 17 33a18 18 0 01-36 0c0-8 4-13 8-17 1 4 3 6 5 7C18 15 20 8 25 2z" fill="#17140f"/><circle cx="24" cy="35" r="5.500" fill="#ff5c39"/><path d="M22 37h4l2 10h-8z" fill="#ff5c39"/></g>';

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
      if (level === LocalAuthentication.SecurityLevel.NONE) return setMsg('Set up a fingerprint or PIN in your phone settings first.');
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock lokin', cancelLabel: 'Cancel', disableDeviceFallback: false });
      if (r.success) return enter();
      if (r.error === 'lockout') setMsg('Too many tries. Try again in 30 seconds.');
    } finally {
      busy.current = false;
    }
  };

  // Keep the name field and Continue in view when the keyboard opens.
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => scroll.current?.scrollToEnd({ animated: true }));
    return () => sub.remove();
  }, []);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.paper }} behavior={keyboardBehavior()}>
      <ScrollView ref={scroll} contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + (step === 'start' ? 176 : 48), paddingHorizontal: 28, paddingBottom: insets.bottom + 48 }} keyboardShouldPersistTaps="handled">
        <Rise i={0}>
          <View accessible accessibilityRole="image" accessibilityLabel="lokin" style={{ transform: [{ rotate: '-6deg' }], alignSelf: 'flex-start' }}>
            <Art xml={MARK} size={112} viewBox="0 0 96 96" />
          </View>
        </Rise>
        <Rise i={1}>
          <SandText size={72} lh={72} w={700} em={-0.03} accessibilityRole="header" style={{ marginTop: 28 }}>lokin</SandText>
          <T size={22} lh={29} color="sub" style={{ marginTop: 8 }}>Your whole life. One app. Less chaos than your notes app.</T>
        </Rise>
        <View style={{ flex: 1, minHeight: 32 }} />
        <Rise i={2} style={{ gap: 12 }}>
          {hasAccount ? (
            <BigBtn label={Platform.OS === 'web' ? 'Open lokin' : 'Unlock with fingerprint'} onPress={unlock} icon={<Icon name="finger" size={22} color={c.onink} />} />
          ) : step === 'name' ? (
            <>
              <Card padH={20} padV={16} style={{ gap: 6 }}>
                <T size={18} lh={24} w={600}>What do we call you?</T>
                <Field value={name} onChangeText={(s) => { setName(s); setMsg(undefined); }} accessibilityLabel="Name" autoComplete="name" textContentType="name" autoFocus
                  returnKeyType="done" blurOnSubmit onSubmitEditing={begin} />
              </Card>
              <BigBtn label="Continue" onPress={begin} />
            </>
          ) : (
            <>
              <BigBtn label="Start on this phone" onPress={() => setStep('name')} />
              <TextBtn label="Try with sample data" onPress={sample} />
            </>
          )}
          {msg ? <T size={14} lh={19} color="danger" center accessibilityLiveRegion="polite">{msg}</T> : null}
          <T size={14} lh={19} color="sub" center style={{ marginTop: 8 }}>Your data stays on this phone.</T>
        </Rise>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
