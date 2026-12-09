import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAlarms } from '@/features/alarms/store';
import { tap } from '@/features/habits/actions';
import { dueDate, isDoneNow, useTasks, type Reminder } from '@/features/tasks/store';
import { fmtTime, shortDue, today as todayKey } from '@/features/today/dates';
import { Lead } from '@/features/today/parts';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Card, Check, Group, Header, IconBtn, Note, Screen, Seg, T } from '@/ui';

/** Artboard: design/screens/Tasks.dc.html. Reminders: pings by time, place or person. */

const SEGS = ['Today', 'Upcoming', 'All'] as const;

function trail(r: Reminder, now: string) {
  if (isDoneNow(r, now)) return 'Done';
  const d = dueDate(r, now);
  if (d <= now) return r.time == null || r.trigger !== 'Time' ? 'Any time' : fmtTime(r.time);
  return shortDue(d, now);
}

function sub(r: Reminder) {
  if (r.from) return r.from;
  if (r.trigger === 'Place') return r.place;
  if (r.trigger === 'Person' && r.person) return `Next time I open ${r.person}`;
  return '';
}

function ReminderRow({ r, first, now }: { r: Reminder; first: boolean; now: string }) {
  const { c } = useTheme();
  const toggle = useTasks((s) => s.toggleReminder);
  const on = isDoneNow(r, now);
  const s = sub(r);
  return (
    <Pressable onPress={() => { tap(); toggle(r.id); }} onLongPress={() => go('RemindEdit', { id: r.id })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityHint="Hold to edit"
      style={{ minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Check on={on} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{r.title}</T>
        {s ? <T size={14} lh={19} color="sub">{s}</T> : null}
      </View>
      <T size={15} color="sub" style={{ maxWidth: '40%', textAlign: 'right' }}>{trail(r, now)}</T>
    </Pressable>
  );
}

export default function Tasks() {
  const [seg, setSeg] = useState<(typeof SEGS)[number]>('Today');
  const reminders = useTasks((s) => s.reminders);
  const alarmsOn = useAlarms((s) => s.alarms.filter((a) => a.on).length);
  const now = todayKey();
  const sorted = [...reminders].sort((a, b) => dueDate(a, now).localeCompare(dueDate(b, now)) || Number(isDoneNow(a, now)) - Number(isDoneNow(b, now)));
  const isToday = (r: Reminder) => dueDate(r, now) <= now && !(r.doneOn && r.doneOn < now);
  const today = sorted.filter(isToday);
  const rows = seg === 'Today' ? today : seg === 'Upcoming' ? sorted.filter((r) => dueDate(r, now) > now) : sorted;
  const due = today.filter((r) => !isDoneNow(r, now)).length;

  return (
    <Screen tab="today" gap={14} header={<Header title="Reminders" sub={due ? `${due} due today. You got this.` : 'All done. You ate.'} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="New reminder" to="RemindEdit" />} />}>
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      {rows.length ? (
        <Card padH={16} padV={2}>{rows.map((r, i) => <ReminderRow key={r.id} r={r} first={i === 0} now={now} />)}</Card>
      ) : (
        <Card><T color="sub">{seg === 'Upcoming' ? 'Nothing coming up.' : 'Nothing here. Tap + to add one.'}</T></Card>
      )}
      <Group rows={[{ lead: <Lead name="bell" />, title: 'Wake-up calls', trail: `${alarmsOn} on`, to: 'Alarms' }]} />
      <Note>Birthdays, medicine, calls and expiry dates land here by themselves.</Note>
    </Screen>
  );
}
