import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { ApiError, cloudConfigured, googleReady, renderGoogleButton, signIn, signInWithGoogle, signInWithGoogleToken, signUp, wakeServer } from '@/lib/cloud';
import { useSettings } from '@/lib/settings';
import { back as goBack } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { BrandMark, Btn, Card, EmptyState, Field, Header, Icon, inputStyle, Nudge, refuse, Screen, Seg, T, useBento, type NudgeRef, Wordmark } from '@/ui';

/** Artboard: design/screens/SignIn.dc.html */

const MODES = ['Sign in', 'Create account'] as const;
type Mode = (typeof MODES)[number];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Plain words for what the server said. */
function say(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Something went wrong. Try again.';
  switch (e.code) {
    case 'bad_credentials': return 'That email and password do not match.';
    case 'email_taken': return 'That email already has an account. Sign in instead.';
    case 'weak_password': return 'Use at least 8 characters for the password.';
    case 'invalid_email': return 'That does not look like an email.';
    case 'too_many_attempts': return 'Too many tries. Wait 15 minutes and try again.';
    case 'bad_google_token': return 'Google sign-in did not go through. Try again.';
    default: return e.message;
  }
}

export default function SignIn() {
  const { c } = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const signedIn = useSettings((s) => s.mode !== 'none');
  const [mode, setMode] = useState<Mode>('Sign in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const emailBox = useRef<NudgeRef>(null);
  const passBox = useRef<NudgeRef>(null);
  const back = from === 'Settings' ? { label: 'Settings', to: 'Settings' } : { label: 'Back', to: 'Login' };

  // After an account opens, Today (or onboarding for a brand new one) takes over.
  const done = () => router.replace(from === 'Settings' ? '/Settings' : '/');

  const submit = async () => {
    const e = email.trim().toLowerCase();
    if (!EMAIL.test(e)) { setMsg('Type your email.'); refuse(emailBox); return; }
    if (password.length < 8) { setMsg('Use at least 8 characters for the password.'); refuse(passBox); return; }
    setBusy(true); setMsg(null);
    try {
      if (mode === 'Sign in') await signIn(e, password);
      else await signUp(e, password, name.trim() || useSettings.getState().name);
      done();
    } catch (err) {
      setMsg(say(err));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true); setMsg(null);
    try {
      if (await signInWithGoogle()) done();
    } catch (err) {
      setMsg(say(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { wakeServer(); }, []);
  // Google's button cannot show progress, so say what is going on. A long wait means the server was asleep.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setSlow(true), 5000);
    return () => { clearTimeout(t); setSlow(false); };
  }, [busy]);

  // On the web, Google's own button: it always opens Google's window, where One Tap is often hidden.
  const [gsi, setGsi] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || !cloudConfigured() || !googleReady()) return;
    void renderGoogleButton('gsi-button', (token) => {
      setBusy(true); setMsg(null);
      signInWithGoogleToken(token).then(done, (err) => setMsg(say(err))).finally(() => setBusy(false));
    }, 360).then(setGsi, () => setGsi(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wide = useBento();
  const field = { ...inputStyle(c.ink, 17, 24, false), borderRadius: 14, backgroundColor: c.fill, paddingHorizontal: 14, minHeight: 50 };

  if (!cloudConfigured()) {
    return (
      <Screen header={<Header title="Sign in" back={back} />}>
        <EmptyState icon="lock" title="Sync is not set up in this build." body="This copy of Betterish has no server address. It still works fully on this device." />
      </Screen>
    );
  }

  const form = (
    <>
      {busy ? (
        <T size={15} lh={20} w={600} center accessibilityLiveRegion="polite">
          {slow ? 'Still going. The server was asleep, so this takes up to a minute.' : 'Signing you in…'}
        </T>
      ) : null}
      {googleReady() ? (
        <>
          {Platform.OS === 'web' ? (
            <View style={{ alignItems: 'center', minHeight: 48, justifyContent: 'center' }}>
              <View nativeID="gsi-button" testID="gsi-button" />
              {gsi ? null : <Btn label={busy ? 'One moment…' : 'Continue with Google'} onPress={() => { void google(); }} disabled={busy} />}
            </View>
          ) : <Btn label={busy ? 'One moment…' : 'Continue with Google'} onPress={() => { void google(); }} disabled={busy} />}
          <T size={14} lh={19} color="sub" center>or with email</T>
        </>
      ) : null}
      <Seg options={MODES} value={mode} onChange={(m) => { setMode(m); setMsg(null); }} />
      <Card padH={16} padV={14} style={{ gap: 10 }}>
        {mode === 'Create account' ? (
          <Field value={name} onChangeText={setName} placeholder="Your name" accessibilityLabel="Name" autoComplete="name" textContentType="name" style={field} />
        ) : null}
        <Nudge ref={emailBox}>
          <Field value={email} onChangeText={(s) => { setEmail(s); setMsg(null); }} placeholder="Email" accessibilityLabel="Email" autoCapitalize="none" autoCorrect={false}
            keyboardType="email-address" autoComplete="email" textContentType="emailAddress" style={field} />
        </Nudge>
        <Nudge ref={passBox}>
          <Field value={password} onChangeText={(s) => { setPassword(s); setMsg(null); }} placeholder={mode === 'Sign in' ? 'Password' : 'Password, 8 characters or more'} accessibilityLabel="Password"
            secureTextEntry autoCapitalize="none" autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'} textContentType={mode === 'Sign in' ? 'password' : 'newPassword'}
            returnKeyType="go" onSubmitEditing={() => { void submit(); }} style={field} />
        </Nudge>
        {msg ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{msg}</T> : null}
      </Card>
      <Btn label={busy ? 'One moment…' : mode} onPress={() => { void submit(); }} disabled={busy} />
      <View style={{ gap: 4 }}>
        <T size={13} lh={18} color="sub" center>
          {signedIn ? 'What is on this device now merges into your account on the first sync.' : 'Signing in on a new device brings your data down from your account.'}
        </T>
      </View>
    </>
  );

  if (wide) {
    return (
      <View testID="signin-wide" style={{ flex: 1, flexDirection: 'row', backgroundColor: c.paper }}>
        <View style={{ flex: 1.1, minWidth: 0, backgroundColor: HERO.butter, justifyContent: 'center', padding: 64, borderRightWidth: 2, borderRightColor: '#17140f' }}>
          <View style={{ maxWidth: 560, width: '100%', alignSelf: 'center' }}>
            <View style={{ alignSelf: 'flex-start' }}><BrandMark size={190} /></View>
            <Wordmark size={112} color="#17140f" style={{ marginTop: 32 }} />
            <T size={28} lh={36} w={600} color="#17140f" style={{ marginTop: 12 }}>Your whole life, a little better. Ish.</T>
          </View>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 440, gap: 16 }}>
            <Pressable onPress={() => goBack(back.to)} accessibilityRole="link" accessibilityLabel={`Back to ${back.label}`} style={{ height: 44, marginLeft: -6, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Icon name="back" size={24} />
              <T>{back.label}</T>
            </Pressable>
            <View>
              <T size={38} lh={42} w={800} title em={-0.02} accessibilityRole="header">{mode === 'Sign in' ? 'Sign in' : 'Create account'}</T>
              <T size={15} lh={20} color="sub" style={{ marginTop: 4 }}>Use Betterish on your phone and the web. Your data syncs to your account.</T>
            </View>
            {form}
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <Screen header={<Header title={mode === 'Sign in' ? 'Sign in' : 'Create account'} sub="Use Betterish on your phone and the web. Your data syncs to your account." back={back} />} gap={16}>
      {form}
    </Screen>
  );
}
