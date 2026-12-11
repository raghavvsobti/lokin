import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';

import { BigBtn, Footer } from '@/features/auth/parts';
import { openPhoneSettings, PERMS, readPerms, request, type PermStatus } from '@/features/auth/perms';
import type { Perm } from '@/features/auth/store';
import { finishOnboarding } from '@/features/shell/onboarding';
import { go, back } from '@/lib/routes';
import { setSettings, useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Card, Header, Note, Screen, Switch, T } from '@/ui';

/** Artboard: design/screens/Setup.dc.html (also opened from Settings > Permissions). */
export default function Setup() {
  const { c } = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromSettings = from === 'Settings';
  const web = Platform.OS === 'web';
  const [status, setStatus] = useState<Partial<Record<Perm, PermStatus>>>({});
  const [msg, setMsg] = useState<Partial<Record<Perm, string>>>({});
  const [loading, setLoading] = useState(!web);
  const [busy, setBusy] = useState(false);
  const wake = useSettings((s) => s.onboarding);

  const refresh = useCallback(async () => {
    const all = await readPerms();
    setStatus(Object.fromEntries(Object.values(all).map((p) => [p.key, p.status])));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (web) return undefined;
    void refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => sub.remove();
  }, [web, refresh]);

  const flip = async (k: Perm) => {
    if (status[k] === 'granted') return setMsg((m) => ({ ...m, [k]: 'Turn it off in phone settings to fully stop it.' }));
    setMsg((m) => ({ ...m, [k]: undefined }));
    try {
      const next = await request(k);
      if (next === 'unknown') return void refresh();
      setStatus((s) => ({ ...s, [k]: next }));
      if (next !== 'granted') setMsg((m) => ({ ...m, [k]: 'Blocked. Open phone settings to allow it.' }));
    } catch {
      setStatus((s) => ({ ...s, [k]: 'denied' }));
      setMsg((m) => ({ ...m, [k]: 'That did not work. Try again.' }));
    }
  };

  const next = async () => {
    if (busy) return;
    if (fromSettings) return back('Settings');
    setBusy(true);
    try {
      await finishOnboarding();
      router.replace('/');
      // New here: the tour opens once, on top of Today.
      go('Tour');
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    if (fromSettings) return back('Settings');
    setSettings({ onboarding: wake ? { ...wake, step: 'lock' } : null });
    router.replace('/Onboard');
  };

  const off = !web && (status.notifications === 'denied' || status.notifications === 'blocked');
  return (
    <Screen header={<Header title="Set up lokin" sub="Turn on what you need. Change it any time." back={{ label: fromSettings ? 'Settings' : 'Back' }} onBack={goBack} />}
      footer={<Footer><BigBtn label={fromSettings ? 'Done' : 'Continue'} onPress={next} disabled={busy} /></Footer>}>
      {off ? (
        <Card padH={16} padV={12} style={{ gap: 4 }}>
          <T w={600} accessibilityLiveRegion="polite">Notifications are off. Pings cannot reach you.</T>
          <Pressable onPress={() => void openPhoneSettings()} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><T w={600} color="tint">Open settings</T></Pressable>
        </Card>
      ) : null}
      {web ? (
        <Card padH={16} padV={16}><T color="sub">Permissions are for the phone app.</T></Card>
      ) : (
        <Card padH={16} padV={2}>
          {PERMS.filter((p) => !(p.key === 'exactAlarms' && Platform.OS !== 'android')).map((p, i) => {
            const on = status[p.key] === 'granted';
            const note = msg[p.key];
            return (
              <View key={p.key} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: loading ? 0.5 : 1 }}>
                <Pressable onPress={() => void flip(p.key)} accessibilityRole="switch" accessibilityLabel={`${p.title}, ${on ? 'on' : 'off'}`} accessibilityState={{ checked: on }}
                  style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T lh={22}>{p.title}</T>
                    <T size={14} lh={19} color="sub">{p.sub}</T>
                  </View>
                  <Switch on={on} />
                </Pressable>
                {note ? (
                  <View style={{ paddingBottom: 8 }}>
                    <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{note}</T>
                    {status[p.key] === 'blocked' || status[p.key] === 'denied' ? (
                      <Pressable onPress={() => void openPhoneSettings()} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><T w={600}>Open settings</T></Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}
      <Note>lokin needs notifications to ping you. It works without the rest.</Note>
    </Screen>
  );
}
