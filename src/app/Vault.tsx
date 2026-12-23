import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Platform, Pressable, View } from 'react-native';

import { router, useLocalSearchParams } from 'expo-router';

import { go } from '@/lib/routes';
import { pickVaultDoc } from '@/features/calendar/actions';
import { dayKey, now, useNow } from '@/lib/time';
import { shareText, SwitchRow, ValueRow, RowsCard, OptionSheet, tick } from '@/features/stash/parts';
import { startNewVault } from '@/features/vault/actions';
import { enterVaultScreen, openSecuritySettings, reauth, touchVault, unlockVault, useVaultLock, lockVault } from '@/features/vault/lock';
import { useVaultDocs } from '@/features/vault/docs';
import { backupText, expiryText, isExpired, isSoon, nextTicket, sortDocs, vaultText } from '@/features/vault/logic';
import { useSecureScreen } from '@/features/vault/secure-screen';
import { useVault } from '@/features/vault/store';
import type { AutoLock } from '@/features/vault/types';
import { TicketCard, Viewer } from '@/features/vault/ui';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Group, H2, Header, Icon, IconBtn, Note, Screen, Section, T, TextBtn } from '@/ui';

/** Artboard: design/screens/Vault.dc.html */

const LOCKS: { value: AutoLock; label: string }[] = [
  { value: 'now', label: 'Right away' },
  { value: '1m', label: 'After 1 minute' },
  { value: '5m', label: 'After 5 minutes' },
];

/** The Unlock button. It takes screen reader focus when the locked card appears, so the first thing read is the way in. */
function UnlockBtn({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  const ref = useRef<ComponentRef<typeof Pressable>>(null);
  useEffect(() => {
    if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, []);
  return (
    <Pressable ref={ref} onPress={onPress} accessibilityRole="button" accessibilityLabel="Unlock"
      style={({ pressed }) => ({ alignSelf: 'stretch', minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
      <T w={600} lh={20} color={c.onink} center>Unlock</T>
    </Pressable>
  );
}

function Locked({ method, message, needsScreenLock, onUnlock }: { method: string; message: string | null; needsScreenLock: boolean; onUnlock: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: 10 }} pad={20}>
      <Icon name={method === 'fingerprint' ? 'finger' : 'lock'} size={40} />
      <T w={600} center>The vault is locked</T>
      <T size={15} lh={20} color="sub" center>{`Open it with your ${method}.`}</T>
      {message ? <T size={15} lh={20} color="danger" center accessibilityLiveRegion="polite">{message}</T> : null}
      <UnlockBtn onPress={onUnlock} />
      {needsScreenLock ? <Btn label="Open settings" kind="s" onPress={openSecuritySettings} style={{ alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

export default function Vault() {
  useSecureScreen();
  const index = useVault((s) => s.docs);
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const docs = useVaultDocs((s) => s.docs);
  const { open, awaitingResume, method, message, needsScreenLock, unreadable } = useVaultLock();
  useNow();
  const today = dayKey();
  const [viewing, setViewing] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [lockPick, setLockPick] = useState(false);
  const [askBlock, setAskBlock] = useState(false);
  const [askFresh, setAskFresh] = useState(false);
  const prompted = useRef(false);
  const params = useLocalSearchParams<{ pick?: string; doc?: string }>();
  /** EventAdd opened the vault to attach a document: a tap picks it and goes back. */
  const picking = params.pick === '1';
  const opened = useRef(false);
  const web = Platform.OS === 'web';
  const has = index.filter((e) => e.deletedAt === null).length > 0;
  const shown = open && !awaitingResume;

  useEffect(() => enterVaultScreen(), []);
  useEffect(() => {
    if (web || !has || prompted.current || open) return;
    prompted.current = true;
    void unlockVault();
  }, [web, has, open]);

  // EventAdd and others open one document by id once the vault is open.
  useEffect(() => {
    if (!shown || opened.current || !params.doc) return;
    opened.current = true;
    if (docs.some((d) => d.id === params.doc)) setViewing(params.doc);
  }, [shown, params.doc, docs]);

  const choose = (id: string, name: string) => {
    tick();
    if (picking) {
      pickVaultDoc(id, name);
      router.back();
    } else setViewing(id);
  };

  const ticket = shown ? nextTicket(docs, today) : undefined;
  const rest = useMemo(() => sortDocs(docs.filter((d) => d.id !== ticket?.id), today), [docs, ticket?.id, today]);
  const found = query.trim() ? rest.filter((d) => d.name.toLowerCase().includes(query.trim().toLowerCase())) : rest;
  const doc = docs.find((d) => d.id === viewing);

  const shareList = async () => {
    const r = shown ? { ok: true } : await unlockVault();
    if (r.ok) await shareText('Betterish vault', vaultText(useVaultDocs.getState().docs, today));
  };

  if (web) {
    return (
      <Screen tab="stuff" header={<Header title="The vault" back={{ label: 'Stash', to: 'Things' }} />}>
        <EmptyState icon="lock" title="The vault lives on your phone." body="Passport, licence, tickets: they are encrypted in the phone app and never leave it, so a browser has nothing to open. Add and read them there." action={{ label: 'Back to Stash', to: 'Things' }} />
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }} onTouchStart={touchVault}>
      <View style={{ flex: 1 }} importantForAccessibility={doc && shown ? 'no-hide-descendants' : 'auto'}>
        <Screen
          tab="stuff"
          header={
            <Header
              title="The vault"
              back={{ label: 'Stash', to: 'Things' }}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {shown ? <TextBtn label="Lock now" onPress={() => { setViewing(null); lockVault(); }} /> : null}
                  <IconBtn icon="plus" label="Add document" to="DocAdd" />
                </View>
              }
            />
          }
        >
          {!has ? (
            <EmptyState icon="lock" title="Nothing in the vault." body="Add your passport, licence or a ticket. Everything stays on this phone, encrypted." action={{ label: 'Add a document', to: 'DocAdd' }} />
          ) : unreadable && !shown ? (
            <Card style={{ gap: 10 }} pad={20}>
              <T w={600}>The vault can't be opened on this phone.</T>
              <T size={15} lh={20} color="sub">Its key is gone, so the documents in it can't be read. Start a new vault to add documents again.</T>
              <Btn label="Start a new vault" kind="s" onPress={() => setAskFresh(true)} />
            </Card>
          ) : !shown ? (
            <Locked method={method} message={message} needsScreenLock={needsScreenLock} onUnlock={() => void unlockVault()} />
          ) : (
            <>
              {picking ? <Note>Tap a document to attach it.</Note> : null}
              {ticket ? <TicketCard d={ticket} onPress={() => choose(ticket.id, ticket.name)} /> : null}
              {rest.length > 8 ? <Card padH={16} padV={4}><Field value={query} onChangeText={setQuery} placeholder="Search" accessibilityLabel="Search documents" style={{ minHeight: 44 }} /></Card> : null}
              {found.length ? (
                <Group
                  rows={found.map((d) => ({
                    key: d.id,
                    lead: <Icon name={d.car ? 'car' : 'doc'} size={22} />,
                    title: d.name,
                    trail: <T size={15} lh={20} w={isSoon(d, today) || isExpired(d, today) ? 600 : 400} color="sub" style={{ textAlign: 'right' }}>{expiryText(d, today)}</T>,
                    onPress: () => choose(d.id, d.name),
                  }))}
                />
              ) : null}
            </>
          )}
          <Card>
            <H2 title="Backup" right={backupText(settings.lastBackup, now())} />
            <T size={15} lh={20} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Photos and documents live only on this phone. Phone backups leave them out, so a new or reset phone starts with an empty vault.</T>
            <Btn label="Share list" kind="s" onPress={() => void shareList()} disabled={!has} />
          </Card>
          {has ? <Note>A lost phone loses these documents. The list has names and dates only, so it is not a backup.</Note> : null}
          <Section title="Vault settings" />
          <RowsCard>
            <ValueRow first title="Lock the vault" value={LOCKS.find((l) => l.value === settings.autoLock)?.label} onPress={() => setLockPick(true)} chevron />
            <SwitchRow title="Block screenshots" sub="Screenshots show a blank screen." on={settings.blockScreenshots} onChange={(v) => (v ? setSettings({ blockScreenshots: true }) : setAskBlock(true))} />
            <SwitchRow title="Show names in alerts" sub="Off keeps names off your lock screen and Stash." on={settings.showNamesInAlerts} onChange={(v) => setSettings({ showNamesInAlerts: v })} />
          </RowsCard>
        </Screen>
      </View>
      {doc && shown ? <Viewer doc={doc} today={today} onClose={() => setViewing(null)} onEdit={() => { setViewing(null); go('DocAdd', { doc: doc.id }); }} /> : null}
      <OptionSheet open={lockPick} title="Lock the vault" options={LOCKS} value={settings.autoLock} onPick={(v) => setSettings({ autoLock: v })} onClose={() => setLockPick(false)} />
      <ConfirmSheet
        open={askFresh}
        title="Start a new vault?"
        body="The documents in the old vault can't be read and will be deleted. This cannot be undone."
        confirmLabel="Start new"
        danger
        onConfirm={async () => {
          setAskFresh(false);
          if (!(await reauth())) return;
          await startNewVault();
          useVaultLock.setState({ unreadable: false, message: null });
        }}
        onCancel={() => setAskFresh(false)}
      />
      <ConfirmSheet open={askBlock} title="Turn off screenshot block?" body="Anyone who can see your screen can copy your documents." confirmLabel="Turn off" danger onConfirm={() => { setSettings({ blockScreenshots: false }); setAskBlock(false); }} onCancel={() => setAskBlock(false)} />
    </View>
  );
}
