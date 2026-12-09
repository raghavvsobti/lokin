import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { cancelAll, scheduleReminder } from '@/features/alarms/schedule';
import {
  LISTS, NUDGES, PLACES, REPEATS, SNOOZES, STYLES, TRIGGERS, useReminder, useTasks, useTodo,
  type Reminder, type Trigger,
} from '@/features/tasks/store';
import { addDays, fmtTime, fromKey, longDate, shortDue, today as todayKey } from '@/features/today/dates';
import { Lead, TimeCard } from '@/features/today/parts';
import { back } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Card, Chips, Field, Group, Header, NameCard, NavBtn, Screen, Seg, T } from '@/ui';

/** Artboard: design/screens/RemindEdit.dc.html. New and edit reminder. */

const cycle = <V,>(list: readonly V[], v: V) => list[(list.indexOf(v) + 1) % list.length];
const NUDGE_MIN: Record<string, number> = { None: 0, '5 min before': 5, '10 min before': 10, '30 min before': 30, '1 hour before': 60 };

type Draft = Omit<Reminder, 'id'>;

function blank(): Draft {
  const now = new Date();
  const later = Math.min(23 * 60 + 45, Math.ceil((now.getHours() * 60 + now.getMinutes() + 60) / 15) * 15);
  return { title: '', from: '', trigger: 'Time', date: todayKey(), time: later, place: PLACES[0], person: '', repeat: 'Never', nudge: '10 min before', style: 'Notification', snooze: '1 hour', list: 'Home', note: '', notifIds: [] };
}

const dayLabel = (k: string) => shortDue(k);

export default function RemindEdit() {
  const { id, task } = useLocalSearchParams<{ id?: string; task?: string }>();
  const stored = useReminder(id);
  const todo = useTodo(task ?? stored?.todoId);
  const [r, setR] = useState<Draft>(() => {
    if (stored) { const { id: _id, ...rest } = stored; return rest; }
    const b = blank();
    return todo ? { ...b, title: todo.title, from: todo.title, todoId: todo.id, date: todo.due && todo.due >= todayKey() ? todo.due : b.date } : b;
  });
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState(false);
  const set = (p: Partial<Draft>) => setR((x) => ({ ...x, ...p }));

  const time = r.time ?? 19 * 60;
  const what =
    r.trigger === 'Time' ? `${shortDue(r.date)}, ${fmtTime(time)}` :
    r.trigger === 'Place' ? r.place :
    `Next time I open ${r.person || 'someone'}`;
  const whatSub =
    r.trigger === 'Time' ? longDate(r.date) :
    r.trigger === 'Place' ? 'Needs location. Uses some battery' :
    r.person ? `Shows on ${r.person}’s Squad page` : 'Shows on their Squad page';

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets[0]) set({ photo: res.assets[0].uri });
  };

  const save = async () => {
    if (!r.title.trim()) return;
    const tasks = useTasks.getState();
    await cancelAll(stored?.notifIds ?? []);
    const draft: Draft = { ...r, title: r.title.trim(), time: r.trigger === 'Time' ? time : r.time, notifIds: [] };
    const rid = tasks.saveReminder({ ...draft, id: stored?.id });
    if (todo) tasks.updateTodo(todo.id, { reminderId: rid });
    back('Tasks');
    if (draft.trigger === 'Time' && draft.style !== 'Silent') {
      const when = fromKey(draft.date);
      when.setHours(Math.floor(time / 60), time % 60, 0, 0);
      const ids = await scheduleReminder({ title: draft.title, body: draft.note || (draft.from ? draft.from : 'Reminder'), date: when, repeat: draft.repeat, style: draft.style, nudgeMin: NUDGE_MIN[draft.nudge] });
      useTasks.getState().saveReminder({ ...draft, id: rid, notifIds: ids });
    }
  };

  const days = Array.from({ length: 7 }, (_, i) => addDays(todayKey(), i));

  return (
    <Screen tab="today" gap={14} header={<Header title={stored ? 'Edit reminder' : 'New reminder'} back={{ label: 'Reminders', to: 'Tasks' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <NameCard label="Remind me to" value={r.title} onChangeText={(v) => set({ title: v })} placeholder="Pick up laundry" bg={HERO.lime} size={28} />
      <Seg options={TRIGGERS} value={r.trigger} onChange={(v: Trigger) => { set({ trigger: v }); setOpen(true); }} />
      <Group rows={[{ lead: <Lead name="bell" />, title: what, sub: whatSub, trail: <Lead d='<path d="M10 7l5 5-5 5"/>' />, onPress: () => setOpen((v) => !v) }]} />
      {open && r.trigger === 'Time' ? (
        <View style={{ gap: 12 }}>
          <Chips single options={days.map(dayLabel)} values={[dayLabel(r.date)]} onToggle={(l) => set({ date: days[days.map(dayLabel).indexOf(l)] })} />
          <TimeCard minutes={time} onMinutes={(m) => set({ time: m })} step={15} />
        </View>
      ) : null}
      {open && r.trigger === 'Place' ? <Chips single options={PLACES} values={[r.place as (typeof PLACES)[number]]} onToggle={(p) => set({ place: p })} /> : null}
      {open && r.trigger === 'Person' ? (
        <Card padV={14}><T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Person</T><Field value={r.person} onChangeText={(v) => set({ person: v })} placeholder="Asha" accessibilityLabel="Person" /></Card>
      ) : null}
      <Group rows={[
        { title: 'Repeat', trail: r.repeat, onPress: () => set({ repeat: cycle(REPEATS, r.repeat) }) },
        { title: 'Early nudge', trail: r.nudge, onPress: () => set({ nudge: cycle(NUDGES, r.nudge) }) },
        { title: 'Style', trail: r.style, to: 'AlarmEdit', onPress: () => set({ style: cycle(STYLES, r.style) }) },
        { title: 'Snooze', trail: r.snooze, onPress: () => set({ snooze: cycle(SNOOZES, r.snooze) }) },
        { title: 'List', trail: r.list, onPress: () => set({ list: cycle(LISTS, r.list) }) },
        { title: 'Note or photo', trail: r.note || r.photo ? [r.note ? 'Note' : '', r.photo ? 'Photo' : ''].filter(Boolean).join(' and ') : 'Add', onPress: () => setExtra((v) => !v) },
      ]} />
      {extra ? (
        <Card style={{ gap: 12 }}>
          <Field value={r.note} onChangeText={(v) => set({ note: v })} placeholder="Add a note" multiline accessibilityLabel="Note" style={{ minHeight: 48 }} />
          {r.photo ? <Image source={{ uri: r.photo }} style={{ width: '100%', height: 180, borderRadius: 16 }} contentFit="cover" accessibilityLabel="Attached photo" /> : null}
          <Btn kind="s" label={r.photo ? 'Change photo' : 'Add photo'} onPress={pickPhoto} />
        </Card>
      ) : null}
      {stored ? <Btn kind="s" label="Delete reminder" color="danger" onPress={async () => { await cancelAll(stored.notifIds); useTasks.getState().removeReminder(stored.id); back('Tasks'); }} /> : null}
    </Screen>
  );
}
