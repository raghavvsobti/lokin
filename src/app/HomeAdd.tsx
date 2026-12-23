import '@/features/gadgets/selectors';
import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Gone, NameInput, PickSheet, useDiscard } from '@/features/care/form';
import { failLine, useDraft } from '@/features/care/media';
import { explainGate, pingGate } from '@/features/care/pings';
import { everyLine, fullDay } from '@/features/care/util';
import { nextDue, pingDayFor, pingIsLate } from '@/features/home/logic';
import { FOR, KIND_LABEL, KINDS, useHome, type ChoreKind, type For } from '@/features/home/store';
import { formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { pickFile, type MediaRef } from '@/lib/media';
import { back } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { addMonths, now, useDayKey, type Day, type Min } from '@/lib/time';
import { Btn, ConfirmSheet, DateField, Field, Group, Header, Labeled, NavBtn, Nudge, Pills, refuse, Screen, Sheet, T, TimeField, Toggles, toast, type NudgeRef } from '@/ui';

/** Artboard: design/screens/HomeAdd.dc.html */

const REPEATS = [{ label: 'Every month', value: 1 }, { label: 'Every 2 months', value: 2 }, { label: 'Every 3 months', value: 3 }, { label: 'Every 4 months', value: 4 }, { label: 'Every 6 months', value: 6 }, { label: 'Every year', value: 12 }, { label: 'Every 2 years', value: 24 }];
const BEFORE = [{ label: 'On the day', value: 0 }, { label: '1 week before', value: 7 }, { label: '2 weeks before', value: 14 }, { label: '1 month before', value: 30 }];
const beforeLine = (d: number) => BEFORE.find((b) => b.value === d)?.label ?? `${d} days before`;
const KIND_OPTIONS = KINDS.map((k) => KIND_LABEL[k]);
/** A `for` route param, when it names one of the choices. */
const presetFor = (p: string | undefined): For => ((FOR as readonly string[]).includes(p ?? '') ? (p as For) : 'Home');
const labelKind = (l: string): ChoreKind => KINDS.find((k) => KIND_LABEL[k] === l) ?? 'other';

export default function HomeAdd() {
  const { id, for: preset } = useLocalSearchParams<{ id?: string; for?: string }>();
  const startFor: For = presetFor(preset);
  const today = useDayKey();
  const old = useHome((s) => s.chores.find((c) => c.id === id && c.deletedAt === null));
  const gadgets = useStat('gadgets.names') ?? [];
  const draft = useDraft();
  const missing = !!id && !old;

  const [name, setName] = useState(old?.name ?? '');
  const [forWhat, setForWhat] = useState<For>(old?.for ?? startFor);
  const [kind, setKind] = useState<ChoreKind>(old?.kind ?? 'other');
  const [gadgetId, setGadgetId] = useState<string | undefined>(old?.gadgetId);
  const [every, setEvery] = useState(old?.everyMonths ?? 4);
  const [never, setNever] = useState(old ? !old.lastDone : false);
  const [last, setLast] = useState<Day>(old?.lastDone ?? today);
  const [before, setBefore] = useState(old?.remindDays ?? 14);
  const [at, setAt] = useState<Min>(old?.remindMin ?? 540);
  const [note, setNote] = useState(old?.note ?? '');
  const [bill, setBill] = useState<MediaRef | undefined>(old?.bill);
  const [sheet, setSheet] = useState<'repeat' | 'before' | 'bill' | 'gadget' | null>(null);
  // What Save is missing and which block it belongs to, so the red line sits under that block.
  const [fault, setFault] = useState<{ at: 'name' | 'date'; text: string } | null>(null);
  const nameBox = useRef<NudgeRef>(null);
  const dateBox = useRef<NudgeRef>(null);
  const [asking, setAsking] = useState(false);

  const dirty = name !== (old?.name ?? '') || forWhat !== (old?.for ?? startFor) || kind !== (old?.kind ?? 'other') || every !== (old?.everyMonths ?? 4) || last !== (old?.lastDone ?? today)
    || never !== (old ? !old.lastDone : false) || before !== (old?.remindDays ?? 14) || at !== (old?.remindMin ?? 540) || note !== (old?.note ?? '') || bill?.id !== old?.bill?.id || gadgetId !== old?.gadgetId;
  const discard = useDiscard(dirty, 'Home');
  if (missing) return <Gone title="Adulting item" line="This chore is gone." back={{ label: 'Adulting', to: 'Home' }} />;

  const draftChore = { everyMonths: every, lastDone: never ? undefined : last, firstDue: never ? (old?.firstDue && every === old.everyMonths ? old.firstDue : addMonths(today, every)) : undefined, createdAt: old?.createdAt ?? 0 };
  const due = nextDue(draftChore);

  const save = async () => {
    if (!name.trim()) { setFault({ at: 'name', text: 'Give it a name' }); refuse(nameBox); return; }
    if (!never && last > today) { setFault({ at: 'date', text: 'That date has not happened yet' }); refuse(dateBox); return; }
    const kept = await draft.commit(bill ? [bill] : []);
    const input = {
      name: name.trim(), for: forWhat, kind: forWhat === 'Car' ? kind : 'other', gadgetId: forWhat === 'Gadget' ? gadgetId : undefined, everyMonths: every,
      lastDone: draftChore.lastDone, firstDue: draftChore.firstDue, remindDays: before, remindMin: at, note: note.trim() || undefined, bill: kept[0],
    } as const;
    const full = { ...input, createdAt: old?.createdAt ?? now() };
    const ping = pingDayFor(full);
    if (old) useHome.getState().update(old.id, input);
    else useHome.getState().add(input);
    haptic.success();
    if (ping) {
      const ok = explainGate(await pingGate('home'), 'home');
      if (ok && pingIsLate(full)) toast('Saved. The reminder day has passed, so we will ping you at the next time you chose.');
      else if (!ok) toast('Saved. Pings are off');
    }
    back('Home');
  };
  const del = () => {
    if (!old) return;
    setAsking(false);
    useHome.getState().remove(old.id);
    toast(`${old.name} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => useHome.getState().restore(old.id) } });
    back('Home');
  };
  const pickBill = async () => {
    const r = await pickFile({ feature: 'home', draftId: draft.draftId, types: ['application/pdf', 'image/*'] });
    setSheet(null);
    if (r.ok) setBill(r.value);
    else if (failLine(r.reason, 'file')) toast(failLine(r.reason, 'file') as string);
  };
  const gadgetName = gadgets.find((g) => g.gadgetId === gadgetId)?.name;

  return (
    <Screen fab={false} tab="stuff" gap={12}
      header={<Header title="Adulting item" back={{ label: 'Cancel', to: 'Home' }} onBack={discard.onBack} right={<NavBtn label="Save" onPress={() => void save()} />} />}>
      <Nudge ref={nameBox}><NameInput label="What needs doing" value={name} onChangeText={(t) => { setName(t); setFault((f) => (f?.at === 'name' ? null : f)); }} placeholder="AC cleaning" error={fault?.at === 'name' ? fault.text : undefined} /></Nudge>
      <Labeled label="For"><Pills options={FOR} value={forWhat} onChange={setForWhat} /></Labeled>
      {forWhat === 'Car' ? <Labeled label="Type"><Pills options={KIND_OPTIONS} value={KIND_LABEL[kind]} onChange={(l) => setKind(labelKind(l))} wrap /></Labeled> : null}
      {forWhat === 'Gadget' ? (
        <Group rows={[{ title: 'Gadget', trail: gadgetName ?? (gadgets.length ? 'Pick one' : 'No gadgets yet'), onPress: gadgets.length ? () => setSheet('gadget') : undefined }]} />
      ) : null}
      <Group rows={[{ title: 'Repeats', trail: everyLine(every), onPress: () => setSheet('repeat') }]} />
      <Toggles rows={[{ title: 'Not done yet', on: never, onChange: setNever }]} minH={52} />
      {never ? null : <Nudge ref={dateBox}><DateField label="Last done" value={last} onChange={(d) => { setLast(d); setFault((f) => (f?.at === 'date' ? null : f)); }} max={today} /></Nudge>}
      {fault?.at === 'date' ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{fault.text}</T> : null}
      <Group rows={[
        { title: 'Next due', trail: fullDay(due, 'long') },
        { lead: 'bell', title: 'Remind me', trail: beforeLine(before), onPress: () => setSheet('before') },
      ]} />
      <TimeField label="Remind at" value={at} onChange={setAt} minuteStep={5} />
      <Labeled label="Note"><Field value={note} onChangeText={setNote} placeholder="Add a note" multiline accessibilityLabel="Note" style={{ minHeight: 44 }} /></Labeled>
      <Group rows={[{ lead: 'lock', title: 'Bill or warranty', trail: bill?.name ?? 'Add', onPress: () => setSheet('bill') }]} />
      {old ? <Btn label="Delete this chore" kind="s" onPress={() => setAsking(true)} /> : null}

      <PickSheet open={sheet === 'repeat'} title="Repeats" options={REPEATS} current={every} onClose={() => setSheet(null)} onPick={(v) => { setEvery(v); setSheet(null); }}
        custom={{ label: 'Or type your own', units: [{ label: 'months', factor: 1 }, { label: 'years', factor: 12 }], min: 1, max: 240, set: (n) => n }} />
      <PickSheet open={sheet === 'before'} title="Remind me" options={BEFORE} current={before} onClose={() => setSheet(null)} onPick={(v) => { setBefore(v); setSheet(null); }} />
      <PickSheet open={sheet === 'gadget'} title="Gadget" options={gadgets.map((g) => ({ label: g.name, value: g.gadgetId }))} current={gadgetId} onClose={() => setSheet(null)} onPick={(v) => { setGadgetId(v); setSheet(null); }} />
      <Sheet open={sheet === 'bill'} onClose={() => setSheet(null)} title="Bill or warranty">
        <T color="sub">Pick a photo or PDF. It stays on this phone.</T>
        <Btn label="Pick a file" onPress={() => void pickBill()} />
        {bill ? <Btn label="Remove file" kind="s" onPress={() => { setBill(undefined); setSheet(null); }} /> : null}
      </Sheet>
      <ConfirmSheet open={asking} title="Delete this chore?" confirmLabel="Delete" danger onConfirm={del} onCancel={() => setAsking(false)} />
      {discard.sheet}
      <View />
      <Btn label="Save item" onPress={() => void save()} />
    </Screen>
  );
}
