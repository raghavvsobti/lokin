import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { go } from '@/lib/routes';
import { dayKey, now, useNow } from '@/lib/time';
import { shareText, SwitchRow, ValueRow, RowsCard, OptionSheet, tick } from '@/features/stash/parts';
import { enterVaultScreen, openSecuritySettings, touchVault, unlockVault, useVaultLock, lockVault } from '@/features/vault/lock';
import { useVaultDocs } from '@/features/vault/docs';
import { backupText, expiryText, isExpired, isSoon, nextTicket, sortDocs, vaultText } from '@/features/vault/logic';
import { useSecureScreen } from '@/features/vault/secure-screen';
import { useVault } from '@/features/vault/store';
import type { AutoLock } from '@/features/vault/types';
import { TicketCard, Viewer } from '@/features/vault/ui';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Group, H2, Header, Icon, IconBtn, Note, Screen, Section, T, TextBtn } from '@/ui';

/** Artboard: design/screens/Vault.dc.html */

const LOCKS: { value: AutoLock; label: string }[] = [
  { value: 'now', label: 'Right away' },
  { value: '1m', label: 'After 1 minute' },
  { value: '5m', label: 'After 5 minutes' },
];

function Locked({ method, message, needsScreenLock, onUnlock }: { method: string; message: string | null; needsScreenLock: boolean; onUnlock: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: 10 }} pad={20}>
      <Icon name={method === 'fingerprint' ? 'finger' : 'lock'} size={40} />
      <T w={600} center>The vault is locked</T>
      <T size={15} lh={20} color="sub" center>{`Open it with your ${method}.`}</T>
      {message ? <T size={15} lh={20} color="danger" center accessibilityLiveRegion="polite">{message}</T> : null}
      <Btn label="Unlock" onPress={onUnlock} style={{ alignSelf: 'stretch' }} />
      {needsScreenLock ? <Btn label="Open settings" kind="s" onPress={openSecuritySettings} style={{ alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

export default function Vault() {
  useSecureScreen();
  const index = useVault((s) => s.docs);
  const settings = useVault((s) => s.settings);
  const setSettings = useVault((s) => s.setSettings);
  const legacy = useVault((s) => s.legacy.length);
  const docs = useVaultDocs((s) => s.docs);
  const { open, awaitingResume, method, message, needsScreenLock, unreadable } = useVaultLock();
  useNow();
  const today = dayKey();
  const [viewing, setViewing] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [lockPick, setLockPick] = useState(false);
  const [askBlock, setAskBlock] = useState(false);
  const prompted = useRef(false);
  const web = Platform.OS === 'web';
  const has = index.filter((e) => e.deletedAt === null).length > 0 || legacy > 0;
  const shown = open && !awaitingResume;

  useEffect(() => enterVaultScreen(), []);
  useEffect(() => {
    if (web || !has || prompted.current || open) return;
    prompted.current = true;
    void unlockVault();
  }, [web, has, open]);

  const ticket = shown ? nextTicket(docs, today) : undefined;
  const rest = useMemo(() => sortDocs(docs.filter((d) => d.id !== ticket?.id), today), [docs, ticket?.id, today]);
  const found = query.trim() ? rest.filter((d) => d.name.toLowerCase().includes(query.trim().toLowerCase())) : rest;
  const doc = docs.find((d) => d.id === viewing);

  const shareList = async () => {
    const r = shown ? { ok: true } : await unlockVault();
    if (r.ok) await shareText('lokin vault', vaultText(useVaultDocs.getState().docs, today));
  };

  if (web) {
    return (
      <Screen tab="stuff" header={<Header title="The vault" back={{ label: 'Stash', to: 'Things' }} />}>
        <EmptyState icon="lock" title="The vault needs the Android app." body="Documents are encrypted on your phone, so there is nothing to open here." />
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
          ) : !shown ? (
            <Locked method={method} message={unreadable ? 'The vault could not be read on this phone.' : message} needsScreenLock={needsScreenLock} onUnlock={() => void unlockVault()} />
          ) : (
            <>
              {ticket ? <TicketCard d={ticket} onPress={() => setViewing(ticket.id)} /> : null}
              {rest.length > 8 ? <Card padH={16} padV={4}><Field value={query} onChangeText={setQuery} placeholder="Search" accessibilityLabel="Search documents" style={{ minHeight: 44 }} /></Card> : null}
              {found.length ? (
                <Group
                  rows={found.map((d) => ({
                    key: d.id,
                    lead: <Icon name={d.car ? 'car' : 'doc'} size={22} />,
                    title: d.name,
                    trail: <T size={15} lh={20} w={isSoon(d, today) || isExpired(d, today) ? 600 : 400} color="sub" style={{ textAlign: 'right' }}>{expiryText(d, today)}</T>,
                    onPress: () => { tick(); setViewing(d.id); },
                  }))}
                />
              ) : null}
            </>
          )}
          <Card>
            <H2 title="Backup" right={backupText(settings.lastBackup, now())} />
            <T size={15} lh={20} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Photos and documents live only on this phone.</T>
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
      <ConfirmSheet open={askBlock} title="Turn off screenshot block?" body="Anyone who can see your screen can copy your documents." confirmLabel="Turn off" danger onConfirm={() => { setSettings({ blockScreenshots: false }); setAskBlock(false); }} onCancel={() => setAskBlock(false)} />
    </View>
  );
}
