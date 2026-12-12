import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { discardDraft, pickFile, takePhoto, uriOf, type MediaRef } from '@/lib/media';
import { newId } from '@/lib/id';
import { back } from '@/lib/routes';
import { addDays, addMonths, dayKey, minOf, now, type Day, type Min } from '@/lib/time';
import { BtnRow, cameraOff, NameField, OptionSheet, photoProblem, RowsCard, SwitchRow, useDiscard, ValueRow } from '@/features/stash/parts';
import { MAX_FILE_BYTES, saveDoc } from '@/features/vault/actions';
import { useVaultDocs } from '@/features/vault/docs';
import { enterVaultScreen, openSecuritySettings, touchVault, unlockVault, useVaultLock, vaultKey } from '@/features/vault/lock';
import { defaultRemind, looksLikeCar, parseRoute, REMIND_LABEL, remindChoices, reminderDate } from '@/features/vault/logic';
import { useSecureScreen } from '@/features/vault/secure-screen';
import { useVault } from '@/features/vault/store';
import { DOC_TYPES, type DocType, type RemindKey } from '@/features/vault/types';
import { Btn, Card, Chips, DateField, EmptyState, Header, Icon, Labeled, NavBtn, Nudge, Pills, refuse, Screen, T, TimeField, toast, type NudgeRef } from '@/ui';

/** Artboard: design/screens/DocAdd.dc.html */

const MB = 1024 * 1024;

export default function DocAdd() {
  useSecureScreen();
  const { doc: editId } = useLocalSearchParams<{ doc?: string }>();
  const editing = useVaultDocs((s) => (editId ? s.docs.find((d) => d.id === editId) : undefined));
  const index = useVault((s) => s.docs);
  const showNames = useVault((s) => s.settings.showNamesInAlerts);
  const setSettings = useVault((s) => s.setSettings);
  const { open, awaitingResume, method, message, needsScreenLock } = useVaultLock();

  const [name, setName] = useState('');
  const [type, setType] = useState<DocType>('ID');
  const [expires, setExpires] = useState<Day | null>(null);
  const [time, setTime] = useState<Min | null>(null);
  const [remind, setRemind] = useState<RemindKey>(defaultRemind('ID'));
  const [touched, setTouched] = useState(false);
  const [car, setCar] = useState(false);
  const [source, setSource] = useState<{ ref: MediaRef; name: string; mime: string } | null>(null);
  const [keepFile, setKeepFile] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [remindPick, setRemindPick] = useState(false);
  const filled = useRef(false);
  const nameBox = useRef<NudgeRef>(null);
  const draftId = useRef(newId()).current;
  const [focusNonce, setFocusNonce] = useState(0);
  const today = dayKey();
  const web = Platform.OS === 'web';

  useEffect(() => enterVaultScreen(), []);
  useEffect(() => {
    if (web || open) return;
    void unlockVault().then((r) => {
      if (!r.ok && r.reason !== 'no_screen_lock') back('Vault');
    });
  }, [web, open]);
  useEffect(() => {
    if (!editing || filled.current) return;
    filled.current = true;
    setName(editing.name);
    setType(editing.type);
    setExpires(editing.expires);
    setTime(editing.time);
    setRemind(editing.remind);
    setCar(editing.car);
    setTouched(true);
  }, [editing]);

  const pickType = (t: DocType) => {
    setType(t);
    if (!touched) setRemind(defaultRemind(t));
    if (t !== 'Insurance' && t !== 'Bill') setCar(false);
    if (t !== 'Ticket') setTime(null);
  };

  const dirty = !!(name.trim() || expires || source) && !(editing && !source && name === editing.name && expires === editing.expires && type === editing.type && remind === editing.remind && car === editing.car && time === editing.time);
  const leave = useCallback(() => {
    void discardDraft(draftId);
    back('Vault');
  }, [draftId]);
  const discard = useDiscard(dirty, 'Discard this document?', leave);

  const take = (ref: MediaRef, fileName: string, mime: string) => {
    setSource({ ref, name: fileName, mime });
    setKeepFile(true);
    setError(null);
  };
  const fromCamera = async () => {
    const r = await takePhoto({ feature: 'vault', draftId });
    if (r.ok) return take(r.value, 'Scan', 'image/jpeg');
    if (r.reason === 'denied' || r.reason === 'blocked') return cameraOff();
    if (r.reason !== 'cancelled') setError(photoProblem(r.reason));
  };
  const fromFiles = async () => {
    const r = await pickFile({ feature: 'vault', draftId, types: ['application/pdf', 'image/*'] });
    if (!r.ok) {
      if (r.reason === 'too-big') setError('That file is over 25 MB.');
      else if (r.reason !== 'cancelled') setError(photoProblem(r.reason));
      return;
    }
    if (r.value.bytes > MAX_FILE_BYTES) {
      setError('That file is over 25 MB.');
      void discardDraft(draftId);
      return;
    }
    take(r.value, r.value.name ?? 'File', r.value.mime);
    if (!name.trim() && r.value.name) setName(r.value.name.replace(/\.[^.]+$/, ''));
  };

  const reminder = expires ? reminderDate(expires, remind, today, minOf(now())) : null;
  const route = type === 'Ticket' ? parseRoute(name) : null;
  const duplicate = index.some((e) => e.deletedAt === null && e.id !== editId && e.type === type && !!expires && e.expires === expires);
  const carHint = (type === 'Insurance' || type === 'Bill') && !car && looksLikeCar(name) ? 'Counts as a car paper.' : null;

  const save = async () => {
    if (saving) return;
    if (!name.trim()) {
      setError('Give it a name.');
      refuse(nameBox);
      setFocusNonce((n) => n + 1);
      return;
    }
    setSaving(true);
    setError(null);
    const r = await saveDoc(
      {
        id: editId, name: name.trim(), type, expires, time, remind, car: car || (!editing && looksLikeCar(name) && (type === 'Insurance' || type === 'Bill')), route,
        source: source ? { uri: uriOf(source.ref), name: source.name, mime: source.mime } : null, removeFile: !keepFile && !source,
      },
      vaultKey(),
    );
    setSaving(false);
    if (!r.ok) {
      setError('Could not save. Nothing was added.');
      return;
    }
    void discardDraft(draftId);
    if (expires && !r.reminder && reminder) toast('Reminder not set');
    back('Vault');
  };

  if (web) {
    return (
      <Screen header={<Header title="Add to the vault" back={{ label: 'Cancel', to: 'Vault' }} />}>
        <EmptyState icon="lock" title="Add documents on your phone." body="Scanning and encrypting happen on the Android app, so a browser cannot add to the vault. Open lokin on your phone to scan a passport, licence or ticket." action={{ label: 'Back to the vault', to: 'Vault' }} />
      </Screen>
    );
  }

  const shown = open && !awaitingResume;
  const expiresLabel = type === 'Ticket' ? 'Date' : 'Expires';
  const bigFile = (source?.ref.bytes ?? 0) > 5 * MB;

  return (
    <View style={{ flex: 1 }} onTouchStart={touchVault}>
      <Screen gap={12} header={<Header title={editing ? 'Edit document' : 'Add to the vault'} back={{ label: 'Cancel', to: 'Vault' }} onBack={discard.ask} right={<NavBtn label={saving ? 'Saving' : 'Save'} onPress={() => void save()} />} />}>
        {!shown ? (
          <Card style={{ alignItems: 'center', gap: 10 }} pad={20}>
            <Icon name="lock" size={40} />
            <T w={600} center>The vault is locked</T>
            <T size={15} lh={20} color="sub" center>{`Open it with your ${method}.`}</T>
            {message ? <T size={15} lh={20} color="danger" center>{message}</T> : null}
            <Btn label="Unlock" onPress={() => void unlockVault()} style={{ alignSelf: 'stretch' }} />
            {needsScreenLock ? <Btn label="Open settings" kind="s" onPress={openSecuritySettings} style={{ alignSelf: 'stretch' }} /> : null}
          </Card>
        ) : (
          <>
            <Card pad={12}>
              <View accessibilityLabel="Document preview" style={{ minHeight: 154, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(128,128,128,0.4)', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12 }}>
                <Icon name="doc" size={40} />
                <T color="sub" center>{source ? source.name : editing?.file && keepFile ? editing.file.name : 'Scan it or pick a file'}</T>
                {source?.mime.startsWith('image/') ? <T size={14} lh={19} color="sub" center>Photo ready. It is encrypted when you save.</T> : null}
              </View>
              <View style={{ marginTop: 12 }}>
                <BtnRow>
                  <Btn label="Scan" onPress={() => void fromCamera()} style={{ flex: 1 }} />
                  <Btn label="Pick file" kind="s" onPress={() => void fromFiles()} style={{ flex: 1 }} />
                </BtnRow>
              </View>
              {editing?.file && keepFile && !source ? <Btn label="Remove file" kind="s" onPress={() => setKeepFile(false)} style={{ marginTop: 8 }} /> : null}
            </Card>
            <Nudge ref={nameBox}><NameField label="Name" focusNonce={focusNonce} value={name} onChangeText={(t) => { setName(t); if (error) setError(null); }} placeholder="Passport" maxLength={60} error={error} hint={type === 'Ticket' && !route ? 'Add the route like DEL to BOM to get a boarding pass.' : carHint ?? undefined} /></Nudge>
            <Labeled label="Type">
              <Pills options={DOC_TYPES} value={type} onChange={pickType} />
            </Labeled>
            {type === 'Insurance' || type === 'Bill' ? (
              <Labeled label="Is it a car paper?">
                <Chips options={['Car paper']} values={car ? ['Car paper'] : []} onToggle={() => setCar(!car)} />
              </Labeled>
            ) : null}
            <RowsCard>
              <DateField label={expiresLabel} value={expires} onChange={(d) => setExpires(d)} onClear={() => setExpires(null)} placeholder="Add"
                min={type === 'Ticket' ? today : addMonths(today, -12)} max={type === 'Ticket' ? addDays(today, 730) : addMonths(today, 360)} testID="doc-date" />
              {type === 'Ticket' ? <TimeField label="Time" value={time} onChange={setTime} placeholder="Add" testID="doc-time" /> : null}
              <ValueRow icon="bell" title="Remind me" value={REMIND_LABEL[remind]} onPress={() => setRemindPick(true)} chevron />
              <ValueRow icon="lock" title="Lock" value={method === 'screen lock' ? 'App lock' : method} />
              <SwitchRow title="Show names in alerts" sub="Off keeps names off your lock screen." on={showNames} onChange={(v) => setSettings({ showNamesInAlerts: v })} />
            </RowsCard>
            {expires && reminder?.tooClose ? <T size={14} lh={19} color="sub">Too close for that. We&apos;ll remind you tomorrow at 9.</T> : null}
            {expires && !reminder ? <T size={14} lh={19} color="sub">No reminder, the date is too close.</T> : null}
            {duplicate ? <T size={14} lh={19} color="sub">You may already have this one.</T> : null}
            {saving && bigFile ? <T size={14} lh={19} color="sub" accessibilityLiveRegion="polite">Encrypting the file…</T> : null}
          </>
        )}
      </Screen>
      <OptionSheet open={remindPick} title="Remind me" options={remindChoices(type).map((k) => ({ value: k, label: REMIND_LABEL[k] }))} value={remind} onPick={(k) => { setRemind(k); setTouched(true); }} onClose={() => setRemindPick(false)} />
      {discard.node}
    </View>
  );
}
