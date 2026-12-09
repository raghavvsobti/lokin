import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { ago, useAccount } from '@/features/account/store';
import { useAuth } from '@/features/auth/store';
import { useSquad } from '@/features/squad/store';
import { usePings } from '@/lib/notify';
import { go } from '@/lib/routes';
import { useSettings, type Appearance } from '@/lib/settings';
import { useTheme } from '@/theme';
import { Avatar, Card, Group, Header, Icon, Pills, Row, Screen, T, type IconName } from '@/ui';

/** Artboard: design/screens/Settings.dc.html */

const ic = (n: IconName) => <Icon name={n} size={22} />;
const SIGN_OUT = '<path d="M14 4h4.500a1.500 1.500 0 011.500 1.500v13a1.500 1.500 0 01-1.500 1.500H14M10 8l-4 4 4 4M6 12h10"/>';
const SLIDERS = '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>';

const LOOKS = ['Match phone', 'Light', 'Dark'] as const;
type Look = (typeof LOOKS)[number];
const toLook: Record<Appearance, Look> = { system: 'Match phone', light: 'Light', dark: 'Dark' };
const fromLook: Record<Look, Appearance> = { 'Match phone': 'system', Light: 'light', Dark: 'dark' };

/** Wipe everything lokin saved on this phone and start fresh. */
async function deleteAll() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('lokin.'));
  await AsyncStorage.multiRemove(keys);
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync('lokin.recovery-phrase').catch(() => {});
  useSquad.setState(useSquad.getInitialState(), true);
  useAccount.setState(useAccount.getInitialState(), true);
  useAuth.setState(useAuth.getInitialState(), true);
  usePings.setState(usePings.getInitialState(), true);
  useSettings.setState({ ...useSettings.getInitialState(), signedIn: false }, true);
}

export default function Settings() {
  const { c } = useTheme();
  const settings = useSettings();
  const account = useAccount();
  const phraseSaved = useAuth((s) => s.phraseSaved);
  const pingsOn = usePings((s) => Object.values(s.on).filter(Boolean).length);
  const [looks, setLooks] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const toggleLock = async () => {
    // Turning the lock on checks the fingerprint once, so nobody locks themselves out.
    if (!settings.appLock && Platform.OS !== 'web') {
      const ok = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      if (!ok) return;
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on app lock' });
      if (!r.success) return;
    }
    settings.set({ appLock: !settings.appLock });
  };

  const signOut = () => {
    settings.set({ signedIn: false });
    router.replace('/Login');
  };

  const del = async () => {
    if (!confirm) return setConfirm(true);
    await deleteAll();
    router.replace('/Login');
  };

  const kids = account.kids.length;

  return (
    <Screen tab="today" gap={14} header={<Header title="Settings" back={{ label: 'Today', to: 'Main' }} />}>
      <Group rows={[{ lead: <Avatar initial={settings.name.slice(0, 1).toUpperCase()} />, title: settings.name, sub: settings.email || 'Google account' }]} />
      <Group rows={[
        { lead: ic('bell'), title: 'Pings', sub: 'What notifies you, and when', trail: `${pingsOn} on`, to: 'Pings' },
        { lead: ic('finger'), title: 'App lock', sub: 'Fingerprint when you open lokin', trail: settings.appLock ? 'On' : 'Off', onPress: toggleLock },
        { lead: ic('save'), title: 'Sync', sub: 'Encrypted backup to your cloud', trail: `Synced ${ago(account.syncedAt)}` },
        { lead: <Icon d={SIGN_OUT} size={22} />, title: 'Sign out', sub: 'Your data stays encrypted on this phone', to: 'Login', onPress: signOut },
      ]} />
      <Group rows={[
        { lead: ic('bell'), title: 'Wake-up calls', sub: 'Times, sounds, quiet hours', trail: '6 on', to: 'Alarms' },
        { lead: ic('clock'), title: 'Travel time', sub: 'Habits follow local time', trail: account.travelTime ? 'On' : 'Off', onPress: () => account.set({ travelTime: !account.travelTime }) },
        { lead: ic('people'), title: 'Kids', trail: `${kids} ${kids === 1 ? 'profile' : 'profiles'}`, to: 'Kids' },
      ]} />
      <Group rows={[
        { lead: ic('save'), title: 'Export and restore', sub: `Last tested ${ago(account.exportTestedAt)}`, to: 'Vault' },
        { lead: ic('lock'), title: 'Recovery phrase', trail: phraseSaved ? 'Saved' : 'Not saved', to: 'Passphrase', onPress: () => go('Passphrase', { from: 'Settings' }) },
        { lead: <Icon d={SLIDERS} size={22} />, title: 'Permissions', to: 'Setup' },
      ]} />
      <Card padH={16} padV={2}>
        <Row first title="Language" trail="English" />
        <Row title="Appearance" trail={toLook[settings.appearance]} onPress={() => setLooks((v) => !v)} />
        {looks ? (
          <View style={{ paddingBottom: 12 }}>
            <Pills options={LOOKS} value={toLook[settings.appearance]} onChange={(l) => settings.set({ appearance: fromLook[l] })} />
          </View>
        ) : null}
      </Card>
      <Card padH={16} padV={2}>
        <Pressable onPress={del} accessibilityRole="button" style={{ minHeight: 50, paddingVertical: 8, justifyContent: 'center' }}>
          <T lh={22} color={c.danger}>{confirm ? 'Tap again to delete everything' : 'Delete account and data'}</T>
          {confirm ? <T size={14} lh={19} color="sub">This wipes lokin on this phone. It cannot be undone.</T> : null}
        </Pressable>
      </Card>
    </Screen>
  );
}
