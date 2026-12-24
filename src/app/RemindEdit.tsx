import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useRef, useState } from 'react';

import { useTasks, useReminder, useTodo } from '@/features/tasks/store';
import { ownSoundRow, SoundSheet } from '@/features/alarms/SoundRows';
import { LISTS, NUDGES, REPEATS, SNOOZES, STYLES, TRIGGERS, type Reminder, type Trigger } from '@/features/tasks/types';
import { useSquad } from '@/features/squad/store';
import { Lead } from '@/features/today/parts';
import { formatDay, formatTime } from '@/lib/format';
import { openNotifySettings, reconcile, useNotifyStatus } from '@/lib/notify';
import { pickPhotos, uriOf } from '@/lib/media';
import { live } from '@/lib/record';
import { SaveBar } from '@/features/today/SaveBar';
import { back } from '@/lib/routes';
import { dayKey, minOf, now, useDayKey, type Day } from '@/lib/time';
import { HERO } from '@/theme';
import { NameBox } from '@/features/shell/NameBox';
import { Btn, Card, Checks, ConfirmSheet, DateField, EmptyState, Field, Group, Header, NavBtn, Screen, Seg, Sheet, T, TimeField, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/RemindEdit.dc.html. New and edit reminder. */

const SHOWN: readonly Trigger[] = TRIGGERS.filter((t) => t !== 'Place');
type Draft = Omit<Reminder, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;
const STYLE_SAY: Record<Reminder['style'], string> = { Silent: 'Shows up with no sound.', Notification: 'One ping with a sound.', Alarm: 'Rings like a call until you stop it.' };
type Pick = 'repeat' | 'nudge' | 'snooze' | 'list' | 'person';

function blank(today: Day): Draft {
  const later = Math.min(23 * 60 + 45, Math.ceil((minOf(now()) + 60) / 15) * 15);
  return { title: '', from: '', trigger: 'Time', date: today, time: later, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '' };
}

export default function RemindEdit() {
  const { id, task } = useLocalSearchParams<{ id?: string; task?: string }>();
  const today = useDayKey();
  const stored = useReminder(id);
  const todo = useTodo(task ?? stored?.todoId);
  const people = useSquad((s) => s.people);
  const notify = useNotifyStatus();
  const A = useTasks.getState();
  const [r, setR] = useState<Draft>(() => {
    if (stored) { const { id: _i, createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = stored; return rest; }
    const b = blank(dayKey());
    return todo ? { ...b, title: todo.title, from: todo.title, todoId: todo.id, date: todo.due && todo.due >= b.date ? todo.due : b.date } : b;
  });
  const [pick, setPick] = useState<Pick | null>(null);
  const [extra, setExtra] = useState(false);
  const [sound, setSound] = useState(false);
  const [asking, setAsking] = useState<'delete' | 'discard' | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  // Set when Save was tapped with something missing, so the missing part turns red.
  const [tried, setTried] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const dateBox = useRef<NudgeRef>(null);
  const timeBox = useRef<NudgeRef>(null);
  const personBox = useRef<NudgeRef>(null);
  const set = (p: Partial<Draft>) => { setDirty(true); setR((x) => ({ ...x, ...p })); };

  if (id && !stored) {
    return (
      <Screen tab="today" header={<Header title="Reminder" back={{ label: 'Reminders', to: 'Tasks' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Tasks') }} />
      </Screen>
    );
  }

  const time = r.time ?? 19 * 60;
  const passed = r.trigger === 'Time' && r.repeat === 'Never' && !stored && r.date === today && time <= minOf(now());
  const pastDay = r.trigger === 'Time' && !stored && r.date < today;
  const ok = r.title.trim().length > 0 && !passed && !pastDay && (r.trigger !== 'Person' || r.person.trim().length > 0);
  const noPerson = r.trigger === 'Person' && r.person.trim().length === 0;
  const wontRing = r.trigger === 'Time' && r.style !== 'Silent' && notify.permission !== 'granted';

  const pickPhoto = async () => {
    const res = await pickPhotos({ feature: 'tasks' });
    if (res.ok && res.value[0]) set({ photo: res.value[0], photoUri: undefined });
    else if (!res.ok && res.reason !== 'cancelled') toast('Could not add that photo.');
  };
  const save = async () => {
    if (!ok || saving) return;
    setSaving(true);
    const person = people.find((p) => p.name === r.person);
    // One write. Scheduling reads the saved record (spec 12).
    const rid = A.saveReminder({ ...r, title: r.title.trim(), time: r.trigger === 'Time' ? time : r.time, personId: person ? person.id : r.personId ?? null, id: stored?.id });
    if (todo) A.updateTodo(todo.id, { reminderId: rid });
    // Save awaits scheduling, then leaves. A failure never loses the reminder (spec 11).
    const res = await reconcile('save');
    if (res.dropped.some((k) => k.startsWith(`task:${rid}:`))) toast('Too many reminders scheduled. This one was saved without a notification.');
    else if (res.problems.includes('permission') || res.problems.includes('schedule-failed') || wontRing) toast('Saved. This one will not ring until alerts are on.', { action: { label: 'Open settings', onPress: () => { void openNotifySettings(); } } });
    back('Tasks');
  };
  // Save with something missing: buzz, shake the part that needs you and say what is missing.
  const refuseSave = () => {
    setTried(true);
    refuse(!r.title.trim() && nameBox, pastDay && dateBox, passed && timeBox, noPerson && personBox);
  };
  const del = () => {
    if (!stored) return;
    A.removeReminder(stored.id);
    setAsking(null);
    toast('Reminder deleted.', { action: { label: 'Undo', onPress: () => A.restoreReminder(stored.id) } });
    back('Tasks');
  };
  const cancel = () => (dirty && !stored ? setAsking('discard') : back('Tasks'));

  const OPTIONS: Record<Exclude<Pick, 'person'>, readonly string[]> = { repeat: REPEATS, nudge: NUDGES, snooze: SNOOZES, list: LISTS };
  const value = (k: Exclude<Pick, 'person'>) => r[k] as string;
  const names = live(people).map((p) => p.name);

  return (
    <Screen tab="today" gap={14} footer={stored ? undefined : <SaveBar dock label="Add reminder" onPress={ok ? () => { void save(); } : refuseSave} />} header={<Header title={stored ? 'Edit reminder' : 'New reminder'} back={{ label: 'Reminders', to: 'Tasks' }} onBack={cancel} right={<NavBtn label="Save" onPress={ok ? () => { void save(); } : refuseSave} />} />}>
      <Nudge ref={nameBox} testID="name-box"><NameBox label="Remind me to" value={r.title} onChangeText={(v) => set({ title: v })} placeholder="Pick up laundry" bg={HERO.pop} size={28} /></Nudge>
      {tried && !r.title.trim() ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Name it first.</T> : null}
      <Seg options={SHOWN} value={r.trigger} onChange={(v: Trigger) => set({ trigger: v })} />
      {r.trigger === 'Time' ? (
        <>
          <Nudge ref={dateBox}><DateField label="Date" value={r.date} min={stored ? undefined : today} onChange={(d) => set({ date: d })} /></Nudge>
          <Nudge ref={timeBox}><TimeField label="Time" value={time} onChange={(m) => set({ time: m })} minuteStep={5} /></Nudge>
          {passed || pastDay ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }}>{pastDay ? 'That day has passed. Pick today or later.' : 'That time has passed. Pick a later time.'}</T> : null}
        </>
      ) : (
        <>
          <Nudge ref={personBox} testID="person-box"><Group rows={[{ lead: <Lead name="call" />, title: r.person ? `Next time I open ${r.person}` : 'Pick a person', sub: r.person ? `Shows on ${r.person}’s Squad page` : 'Shows on their Squad page', onPress: () => setPick('person') }]} /></Nudge>
          {tried && noPerson ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Pick a person first.</T> : null}
        </>
      )}
      {r.trigger === 'Time' ? (
        <View style={{ gap: 6 }}>
          <T size={15} w={600} style={{ marginHorizontal: 4 }}>How should it remind you?</T>
          <Seg options={STYLES} value={r.style} onChange={(v) => set({ style: v })} />
          <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>{STYLE_SAY[r.style]}</T>
        </View>
      ) : null}
      <Group rows={[
        { title: 'Repeat', trail: r.repeat, onPress: () => setPick('repeat') },
        { title: 'Early nudge', trail: r.nudge, onPress: () => setPick('nudge') },
        ...(r.style === 'Silent' || r.trigger !== 'Time' ? [] : ownSoundRow(r.style === 'Alarm' ? 'alarm' : 'notification', r, () => setSound(true))),
        { title: 'Snooze', trail: r.snooze, onPress: () => setPick('snooze') },
        { title: 'List', trail: r.list, onPress: () => setPick('list') },
        { title: 'Note or photo', trail: r.note || r.photo || r.photoUri ? [r.note ? 'Note' : '', r.photo || r.photoUri ? 'Photo' : ''].filter(Boolean).join(' and ') : 'Add', onPress: () => setExtra((v) => !v) },
      ]} />
      {extra ? (
        <Card style={{ gap: 12 }}>
          <Field value={r.note} onChangeText={(v) => set({ note: v })} placeholder="Add a note" multiline accessibilityLabel="Note" style={{ minHeight: 48 }} />
          {r.photo || r.photoUri ? <Image source={{ uri: r.photo ? uriOf(r.photo) : r.photoUri }} style={{ width: '100%', height: 180, borderRadius: 16 }} contentFit="cover" accessibilityLabel="Attached photo" /> : null}
          <Btn kind="s" label={r.photo || r.photoUri ? 'Change photo' : 'Add photo'} onPress={pickPhoto} />
        </Card>
      ) : null}
      {wontRing ? <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>Notifications are off, so this will be saved but will not ring.</T> : null}
      {stored ? <Btn kind="s" label="Delete reminder" color="danger" onPress={() => setAsking('delete')} /> : null}

      <SoundSheet open={sound} what={r.style === 'Alarm' ? 'alarm' : 'notification'} value={r} onPick={set} onClose={() => setSound(false)} />
      {(Object.keys(OPTIONS) as Exclude<Pick, 'person'>[]).map((k) => (
        <Sheet key={k} open={pick === k} onClose={() => setPick(null)} title={k === 'nudge' ? 'Early nudge' : k.charAt(0).toUpperCase() + k.slice(1)}>
          <Checks rows={OPTIONS[k].map((o) => ({ title: o, on: o === value(k), onChange: () => { set({ [k]: o } as Partial<Draft>); setPick(null); } }))} />
        </Sheet>
      ))}
      <Sheet open={pick === 'person'} onClose={() => setPick(null)} title="Person">
        {names.length ? <Checks rows={names.map((n) => ({ title: n, on: n === r.person, onChange: () => { set({ person: n }); setPick(null); } }))} /> : null}
        <Field value={r.person} onChangeText={(v) => set({ person: v })} placeholder="Asha" accessibilityLabel="Person" style={{ minHeight: 44 }} />
      </Sheet>
      <ConfirmSheet open={asking === 'delete'} title="Delete this reminder?" body="You can undo for a few seconds." confirmLabel="Delete" danger onConfirm={del} onCancel={() => setAsking(null)} />
      <ConfirmSheet open={asking === 'discard'} title="Discard this reminder?" confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setAsking(null); back('Tasks'); }} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
