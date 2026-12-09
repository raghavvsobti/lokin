import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BigBtn } from '@/features/auth/parts';
import { useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Art, Card, Field, Icon, T } from '@/ui';

/** Artboard: design/screens/Login.dc.html */

const MARK = '<rect width="96" height="96" rx="28" fill="#c6ff3d"/><g transform="translate(16 12) scale(1.300)"><path d="M25 2c2 10 17 17 17 33a18 18 0 01-36 0c0-8 4-13 8-17 1 4 3 6 5 7C18 15 20 8 25 2z" fill="#1d1d1f"/><circle cx="24" cy="35" r="5.500" fill="#c6ff3d"/><path d="M22 37h4l2 10h-8z" fill="#c6ff3d"/></g>';

export default function Login() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const [step, setStep] = useState<'start' | 'account'>('start');
  const [name, setName] = useState(settings.name);
  const [email, setEmail] = useState(settings.email);
  const [msg, setMsg] = useState<string>();

  /**
   * "Continue with Google".
   * Google sign-in (expo-auth-session + OAuth client IDs) is not wired yet. Until it is,
   * this creates the account on this phone: name and email go to settings and the
   * user is signed in. To wire Google later, replace this step with the OAuth flow
   * and fill name/email from the Google profile, then keep the same navigation.
   */
  const google = () => {
    if (step === 'start') return setStep('account');
    if (!name.trim()) return setMsg('Add your name first.');
    settings.set({ name: name.trim(), email: email.trim(), signedIn: true });
    router.replace('/Setup');
  };

  const unlock = async () => {
    setMsg(undefined);
    if (Platform.OS === 'web' || !(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) {
      return setMsg('No fingerprint set up on this device. Continue with Google instead.');
    }
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock lokin', cancelLabel: 'Cancel' });
    if (r.success) {
      settings.set({ signedIn: true });
      router.replace('/');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + (step === 'start' ? 176 : 48), paddingHorizontal: 28, paddingBottom: insets.bottom + 48 }} keyboardShouldPersistTaps="handled">
        <View accessible accessibilityRole="image" accessibilityLabel="lokin">
          <Art xml={MARK} size={112} viewBox="0 0 96 96" />
        </View>
        <T size={72} lh={72} w={700} title em={-0.03} accessibilityRole="header" style={{ marginTop: 28 }}>lokin</T>
        <T size={22} lh={29} color="sub" style={{ marginTop: 8 }}>Your whole life. One app. Zero chaos.</T>
        <View style={{ flex: 1, minHeight: 32 }} />
        <View style={{ gap: 12 }}>
          {step === 'account' ? (
            <Card padH={20} padV={16} style={{ gap: 12 }}>
              <View>
                <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Name</T>
                <Field value={name} onChangeText={(s) => { setName(s); setMsg(undefined); }} placeholder="Raghhav" accessibilityLabel="Name" autoComplete="name" />
              </View>
              <View>
                <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Email</T>
                <Field value={email} onChangeText={setEmail} placeholder="you@gmail.com" accessibilityLabel="Email" autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
              </View>
            </Card>
          ) : null}
          <BigBtn label="Continue with Google" onPress={google} />
          <BigBtn kind="s" label="Unlock with fingerprint" onPress={unlock} icon={<Icon name="finger" size={22} />} />
          {msg ? <T size={13} lh={18} color="danger" center>{msg}</T> : null}
          <T size={13} lh={18} color="sub" center style={{ marginTop: 8 }}>Encrypted on this phone before it syncs.</T>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
