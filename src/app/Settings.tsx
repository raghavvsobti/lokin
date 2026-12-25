import { UsageCard } from '@/features/usage/UsageCard';
import '@/features/shell/selectors';
import { Bio, bio, pin, unlockWays } from '@/lib/bio';
import { cloudConfigured, deleteAccount, signOut as cloudSignOut, syncNow, useCloud } from '@/lib/cloud';
import { useBoost } from '@/features/boost/store';
import { useCheckin } from '@/features/checkin/store';
import { useDiscover } from '@/features/discover/store';
import '@/features/kids/selectors';
import '@/features/alarms/selectors';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { MoodIconRow } from '@/features/nudges/MoodIconRow';
import { QuietHoursSheet, quietLine } from '@/features/shell/QuietHours';
import { exportEverything } from '@/features/shell/export';
import { nameError, cleanName } from '@/features/shell/name';
import { applyUpdate, checkForUpdate, useUpdate } from '@/features/shell/ota';
import { LockLookSheet } from '@/features/shell/LockLook';
import { PhotoLogSheet, photoSyncLine } from '@/features/shell/PhotoLog';
import { ThemePicker } from '@/features/shell/ThemePicker';
import { applyDemo } from '@/lib/demo';
import { eraseThisPhone } from '@/lib/erase';
import { ago, initialOf } from '@/lib/format';
import { authenticate } from '@/lib/gate';
import { registry } from '@/lib/registry';
import { go } from '@/lib/routes';
import { setSettings, useSettings, type Appearance } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { now } from '@/lib/time';
import { LOOK_NAMES } from '@/ui/lock/scenes';
import { Rise } from '@/features/today/Rise';
import { themeOf, useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, Field, Group, Header, Icon, Pills, Row, Screen, Section, Seg, Sheet, Switch, T, toast, useBreakpoint, type IconName } from '@/ui';

/** Artboard: design/screens/Settings.dc.html */

const ic = (n: IconName) => <Icon name={n} size={22} />;
const SIGN_OUT = '<path d="M14 4h4.500a1.500 1.500 0 011.500 1.500v13a1.500 1.500 0 01-1.500 1.500H14M10 8l-4 4 4 4M6 12h10"/>';

const LOOKS = ['Match phone', 'Light', 'Dark'] as const;
type Look = (typeof LOOKS)[number];
const LAYOUTS = ['Bento', 'Classic'] as const;
const TOPS = ['Sky', 'Card'] as const;
const SQUAD_TOPS = ['Orbit', 'Faces'] as const;
const toLook: Record<Appearance, Look> = { system: 'Match phone', light: 'Light', dark: 'Dark' };
const fromLook: Record<Look, Appearance> = { 'Match phone': 'system', Light: 'light', Dark: 'dark' };

const CLOCKS = ['Match phone', '12 hour', '24 hour'] as const;
type Clock = (typeof CLOCKS)[number];
const toClock = { system: 'Match phone', '12h': '12 hour', '24h': '24 hour' } as const;
const fromClock: Record<Clock, 'system' | '12h' | '24h'> = { 'Match phone': 'system', '12 hour': '12h', '24 hour': '24h' };

const WEEKS = ['Match phone', 'Monday', 'Sunday'] as const;
type Week = (typeof WEEKS)[number];
const toWeek = { system: 'Match phone', mon: 'Monday', sun: 'Sunday' } as const;
const fromWeek: Record<Week, 'system' | 'mon' | 'sun'> = { 'Match phone': 'system', Monday: 'mon', Sunday: 'sun' };

type Sheets = null | 'name' | 'quiet' | 'export' | 'signout' | 'delete' | 'sample-off' | 'looks' | 'theme' | 'clock' | 'week' | 'where' | 'drop' | 'lock-look' | 'photo-log';

export default function Settings() {
  const { c, theme } = useTheme();
  const s = useSettings();
  // The layout choice only matters on a web window 600 or wider; phones keep the screen as it was.
  const bigWeb = useBreakpoint() !== 'phone';
  const alarmsOn = useStat('alarms.onCount');
  const switchedOff = useDiscover((d) => d.off.length);
  const boostOn = useBoost((b) => b.on);
  const boostPer = useBoost((b) => b.perDay);
  const checkOn = useCheckin((c) => c.on);
  const pingsOn = useStat('pings.onCount') ?? 0;
  const kids = useStat('kids.count');
  const [open, setOpen] = useState<Sheets>(null);
  const cloud = useCloud();
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState<string>();
  const [lockMsg, setLockMsg] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const web = Platform.OS === 'web';
  const hasData = registry.hasUserData();
  const close = () => setOpen(null);
  const account = s.mode === 'google';

  const toggleLock = async () => {
    setLockMsg(undefined);
    const r = await authenticate(s.appLock ? 'Turn off app lock' : 'Turn on app lock');
    if (r === 'none') return setLockMsg(`Set up ${unlockWays()} in your phone settings first.`);
    if (r === 'ok') setSettings({ appLock: !s.appLock });
  };

  const saveName = () => {
    const bad = nameError(draft);
    if (bad) return setErr(bad);
    setSettings({ name: cleanName(draft) });
    close();
  };

  const doExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportEverything();
    } catch {
      toast('Could not export. Try again.');
    } finally {
      setExporting(false);
    }
  };

  const sampleOn = async (on: boolean) => {
    if (on) {
      const r = applyDemo(true);
      if (!r.ok) toast('Clear your data first.');
    } else setOpen('sample-off');
  };

  const signOut = async () => {
    close();
    if (cloud.user) await cloudSignOut().catch(() => undefined);
    setSettings({ mode: 'none' });
    router.replace('/Login');
  };
  const dropAccount = async () => {
    close();
    try {
      await deleteAccount();
      toast('Account deleted. This device keeps its data.');
    } catch {
      toast('Could not delete the account. Check your connection and try again.');
    }
  };
  const syncTap = async () => {
    const ok = await syncNow();
    toast(ok ? 'Synced.' : useCloud.getState().error ?? 'Could not sync.');
  };

  const erase = async () => {
    close();
    await eraseThisPhone();
    router.replace('/Login');
  };

  const update = useUpdate();
  const updateTap = () => {
    if (update.status === 'ota-ready' || update.status === 'apk-ready') void applyUpdate();
    else void checkForUpdate();
  };
  const updateSub = {
    idle: 'Tap to check',
    checking: 'Checking…',
    'ota-ready': 'Tap to restart with the update',
    'apk-ready': 'A new version is ready to download',
    'up-to-date': 'You have the latest version',
    error: 'Could not check. Try again',
  }[update.status];
  const updateTrail = update.status === 'ota-ready' ? 'Restart' : update.status === 'apk-ready' ? 'Download' : undefined;

  const version = Constants.expoConfig?.version ?? '';
  return (
    <Screen gap={16} header={<Header title="Settings" back={{ label: 'Today', to: 'Main' }} />}>
      <Rise i={0}>
      <Group rows={[{
        lead: (
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
            {initialOf(s.name) ? <T w={600}>{initialOf(s.name)}</T> : <Icon name="people" size={22} />}
          </View>
        ),
        title: s.name || 'Add your name',
        sub: account ? 'Google account' : 'On this phone',
        trail: s.demo ? 'Sample data' : undefined,
        onPress: () => { setDraft(s.name); setErr(undefined); setOpen('name'); },
      }]} />
      </Rise>
      <UsageCard />
      <Section title="Nudges" />
      <Group rows={[
        { lead: ic('bell'), title: 'Pings', sub: 'What notifies you, and when', trail: pingsOn > 0 ? `${pingsOn} on` : 'All off', to: 'Pings' },
        { lead: ic('moon'), title: 'Quiet hours', sub: 'Medicine and wishes still ring', trail: quietLine(s), onPress: () => setOpen('quiet') },
        { lead: ic('bell'), title: 'Wake-up calls', sub: 'Times, sounds, quiet hours', trail: alarmsOn ? `${alarmsOn} on` : 'None', to: 'Alarms' },
        { lead: ic('grow'), title: 'Daily boost', sub: 'Random lines to keep you going', trail: boostOn ? `${boostPer} a day` : 'Off', to: 'Boost' },
        { lead: ic('check'), title: 'Check-in', sub: 'Meals, drinks, haircuts', trail: checkOn ? 'On' : 'Off', to: 'CheckIn' },
      ]} />
      <Section title="Make it yours" />
      <Group rows={[{ lead: ic('check'), title: 'Your Betterish', sub: switchedOff > 0 ? `${switchedOff} switched off` : 'Everything is on', to: 'Yours' }]} />
      <Card padH={16} padV={2}>
        <Row first title="Theme" trail={themeOf(theme).label} onPress={() => setOpen('theme')} />
        <Row title="Appearance" trail={toLook[s.appearance]} onPress={() => setOpen('looks')} />
        <Row title="Time format" trail={toClock[s.timeFormat]} onPress={() => setOpen('clock')} />
        <Row title="First day of week" trail={toWeek[s.weekStart]} onPress={() => setOpen('week')} />
        <MoodIconRow />
        <View style={{ paddingVertical: 12, gap: 8, borderTopWidth: 1, borderTopColor: c.line }}>
          <T size={16} lh={22}>Top of Today</T>
          <Seg options={TOPS} value={s.homeTop === 'card' ? 'Card' : 'Sky'} onChange={(t) => setSettings({ homeTop: t === 'Card' ? 'card' : 'sky' })} />
        </View>
        <View style={{ paddingVertical: 12, gap: 8, borderTopWidth: 1, borderTopColor: c.line }}>
          <T size={16} lh={22}>Top of Squad</T>
          <Seg options={SQUAD_TOPS} value={s.squadTop === 'faces' ? 'Faces' : 'Orbit'} onChange={(t) => setSettings({ squadTop: t === 'Faces' ? 'faces' : 'orbit' })} />
        </View>
        {bigWeb ? (
          <View style={{ paddingVertical: 12, gap: 8 }}>
            <T size={16} lh={22}>Layout</T>
            <Seg options={LAYOUTS} value={s.webLayout === 'classic' ? 'Classic' : 'Bento'} onChange={(l) => setSettings({ webLayout: l === 'Classic' ? 'classic' : 'bento' })} />
          </View>
        ) : null}
      </Card>
      <Section title="Locked down" />
      <Group rows={[
        ...(web ? [] : [{ lead: ic('finger'), title: 'App lock', sub: `${Bio()} or phone ${pin()} when you open Betterish`, trail: s.appLock ? 'On' : 'Off', onPress: () => void toggleLock() }]),
        ...(!web && s.appLock ? [{ lead: ic('clock'), title: 'Wait a minute before locking', sub: s.lockAfterSec ? 'Locks after 1 minute away' : 'Locks the moment you leave', trail: s.lockAfterSec ? 'On' : 'Off', onPress: () => setSettings({ lockAfterSec: s.lockAfterSec ? 0 : 60 }) }] : []),
        ...(!web && s.appLock ? [{ lead: <Icon name="lock" size={22} />, title: 'Lock screen look', sub: 'The scene behind the Buddha', trail: LOOK_NAMES[s.lockLook], onPress: () => setOpen('lock-look') }] : []),
        { lead: ic('clock'), title: 'Travel time', sub: 'Reminders follow the phone clock', trail: s.travelTime ? 'On' : 'Off', onPress: () => setSettings({ travelTime: !s.travelTime }) },
        { lead: <Icon name="save" size={22} />, title: 'Permissions', onPress: () => go('Setup', { from: 'Settings' }) },
      ]} />
      {lockMsg ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{lockMsg}</T> : null}
      {web ? null : (
        <Card padH={16} padV={2}>
          <Pressable onPress={() => setSettings({ emergencyOnLock: !s.emergencyOnLock })} accessibilityRole="switch"
            accessibilityLabel={`Emergency card on lock screen, ${s.emergencyOnLock ? 'on' : 'off'}`} accessibilityState={{ checked: s.emergencyOnLock }}
            style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>Emergency card on lock screen</T>
              <T size={14} lh={19} color="sub">Anyone holding the phone can see it when app lock is on</T>
            </View>
            <Switch on={s.emergencyOnLock} />
          </Pressable>
        </Card>
      )}
      <Section title="Your stuff" />
      <Group rows={[
        ...(cloud.user ? [
          { lead: ic('people'), title: cloud.user.email, sub: s.demo ? 'Paused while sample data is on' : cloud.status === 'syncing' ? 'Syncing…' : cloud.error ?? (cloud.lastSyncAt ? `Synced ${ago(cloud.lastSyncAt, now())}` : 'Not synced yet'), trail: 'Sync now', onPress: () => { void syncTap(); } },
          { lead: ic('doc'), title: 'Photo sync', sub: photoSyncLine(cloud.media, cloud.mediaLog), onPress: () => setOpen('photo-log') },
        ] : cloudConfigured() ? [
          { lead: ic('people'), title: s.mode === 'cloud' ? 'Sync is off' : 'Sync and web', sub: s.mode === 'cloud' ? 'You are signed out. Sign in again to sync.' : 'Sign in to back up and use Betterish on the web', onPress: () => router.push({ pathname: '/SignIn', params: { from: 'Settings' } }) },
        ] : []),
        { lead: ic('lock'), title: 'Where your data lives', sub: cloud.user ? 'On this device and in your Betterish account.' : 'Only on this phone. Not syncing yet.', trail: cloud.user ? 'Synced' : 'This phone', onPress: () => setOpen('where') },
        { lead: ic('save'), title: 'Export everything', sub: 'Your backup. Photos and recordings are not in this file yet.', trail: s.lastExportAt ? `Last export ${ago(s.lastExportAt, now())}` : 'Never', onPress: () => setOpen('export') },
        { lead: ic('people'), title: 'Kids', trail: kids == null ? undefined : `${kids} ${kids === 1 ? 'profile' : 'profiles'}`, to: 'Kids' },
      ]} />
      <Card padH={16} padV={2}>
        <Row first title="Sample data" sub={s.demo ? 'Fake people and numbers to look around' : hasData ? 'Clear your data first.' : 'Fake people and numbers to look around'}
          onPress={hasData && !s.demo ? undefined : () => void sampleOn(!s.demo)} trail={s.demo ? 'On' : 'Off'} />
      </Card>
      <Section title="About Betterish" />
      <Card padH={16} padV={2}>
        <Row first title="Take the tour" sub="The 60 second version of Betterish" to="Tour" />
        <Row title="Home screen widgets" sub="One tap shortcuts. Android only for now." to="Widget" />
        {web ? null : <Row title="Check for updates" sub={updateSub} trail={updateTrail} onPress={updateTap} />}
        <Row title="About" trail={version ? `Version ${version}` : undefined} onPress={() => void Linking.openURL('https://github.com/').catch(() => undefined)} />
      </Card>
      <Section title="Exit doors" />
      {/* Signing out of nothing is a dead end: only a signed-in account has anything to sign out of. */}
      {cloud.user ? (
        <Group rows={[
          { lead: <Icon d={SIGN_OUT} size={22} />, title: 'Sign out', sub: 'Your data stays on this phone', onPress: () => setOpen('signout') },
        ]} />
      ) : null}
      <Card padH={16} padV={2}>
        <Pressable onPress={() => setOpen('delete')} accessibilityRole="button" accessibilityHint="Opens a confirmation" style={{ minHeight: 50, paddingVertical: 8, justifyContent: 'center' }}>
          <T lh={22} color={c.danger}>{account ? 'Delete account and data' : 'Erase this phone'}</T>
        </Pressable>
      </Card>

      <Sheet open={open === 'name'} onClose={close} title="Your name">
        <Field value={draft} onChangeText={(t) => { setDraft(t); setErr(undefined); }} accessibilityLabel="Name" autoComplete="name" returnKeyType="done" onSubmitEditing={saveName} />
        {err ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{err}</T> : null}
        <Btn label="Save" onPress={saveName} />
      </Sheet>
      <QuietHoursSheet open={open === 'quiet'} onClose={close} />
      <Sheet open={open === 'export'} onClose={close} title="Export everything">
        <T size={15} lh={20} color="sub">Saves what is on this phone as one file you can keep. Photos and recordings are not in this file yet.</T>
        <T size={15} lh={20} w={600} color="danger">This file is not encrypted. It includes your locked notes. Keep it somewhere private.</T>
        <Btn label={exporting ? 'Exporting' : 'Export everything'} onPress={() => void doExport()} disabled={exporting} />
        <Btn label="Close" kind="s" onPress={close} />
      </Sheet>
      <Sheet open={open === 'where'} onClose={close} title="Where your data lives">
        <T size={15} lh={20} color="sub">{cloud.user
          ? `Everything is saved on this device and synced to your Betterish account (${cloud.user.email}), so it shows up on the web and on any phone you sign in on. Photos, recordings and vault documents stay on this phone for now.`
          : 'Everything is saved on this phone only. Nothing is uploaded and nothing syncs yet. Use Export everything to keep a backup.'}</T>
        {cloud.user ? <Btn label="Delete my account" kind="s" onPress={() => setOpen('drop')} /> : null}
        <Btn label="Close" kind="s" onPress={close} />
      </Sheet>
      <Sheet open={open === 'theme'} onClose={close} title="Theme">
        <ThemePicker />
        <Btn label="Done" onPress={close} />
      </Sheet>
      <Sheet open={open === 'looks'} onClose={close} title="Appearance">
        <Pills options={LOOKS} value={toLook[s.appearance]} onChange={(l) => setSettings({ appearance: fromLook[l] })} />
        <Btn label="Done" onPress={close} />
      </Sheet>
      <LockLookSheet open={open === 'lock-look'} onClose={close} />
      <PhotoLogSheet open={open === 'photo-log'} onClose={close} onSync={() => { void syncTap(); }} />
      <Sheet open={open === 'clock'} onClose={close} title="Time format">
        <Pills options={CLOCKS} value={toClock[s.timeFormat]} onChange={(l) => setSettings({ timeFormat: fromClock[l] })} />
        <Btn label="Done" onPress={close} />
      </Sheet>
      <Sheet open={open === 'week'} onClose={close} title="First day of week">
        <Pills options={WEEKS} value={toWeek[s.weekStart]} onChange={(l) => setSettings({ weekStart: fromWeek[l] })} />
        <Btn label="Done" onPress={close} />
      </Sheet>
      <ConfirmSheet open={open === 'drop'} title="Delete your Betterish account?" body="Everything synced to the account is deleted from the server. This device keeps its own copy." confirmLabel="Delete account" danger onConfirm={() => { void dropAccount(); }} onCancel={close} />
      <ConfirmSheet open={open === 'signout'} title="Sign out of Betterish?" body="Your data stays on this phone." confirmLabel="Sign out" onConfirm={() => { void signOut(); }} onCancel={close} />
      <ConfirmSheet open={open === 'sample-off'} title="Remove sample data?" body="Anything you added while trying it goes too." confirmLabel="Remove sample data" danger
        onConfirm={() => { close(); void applyDemo(false).then(() => router.replace('/')); }} onCancel={close} />
      <ConfirmSheet open={open === 'delete'} title="Delete everything" danger typeToConfirm="delete" confirmLabel="Delete everything"
        body="This removes your habits, notes, vault, photos kept by Betterish and scheduled pings from this phone. It cannot be undone." onConfirm={() => void erase()} onCancel={close} />
    </Screen>
  );
}
