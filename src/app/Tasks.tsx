import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAlarms } from '@/features/alarms/store';
import { dueDate, isDoneNow, lateDays } from '@/features/tasks/due';
import { useTasks } from '@/features/tasks/store';
import type { Reminder } from '@/features/tasks/types';
import { shortDue } from '@/features/today/dates';
import { Lead } from '@/features/today/parts';
import { formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { openNotifySettings, useNotifyStatus } from '@/lib/notify';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useDayKey, type Day } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Check, ConfirmSheet, Group, H2, Header, IconBtn, Note, Screen, Seg, T, toast } from '@/ui';

/** Artboard: design/screens/Tasks.dc.html. Reminders: pings by time, place or person. */

const SEGS = ['Today', 'Upcoming', 'All'] as const;

function trail(r: Reminder, now: Day) {
  if (isDoneNow(r, now)) return 'Done';
  const late = lateDays(r, now);
  if (late > 0) return `Late, ${late}d`;
  if (r.trigger === 'Person' && r.person) return r.person;
  const d = dueDate(r, now);
  if (d <= now) return r.time == null || r.trigger !== 'Time' ? 'Any time' : formatTime(r.time);
  return shortDue(d, now);
}

const SOURCE: Record<string, { text: string; to?: string }> = { squad: { text: 'From Squad', to: 'Squad' }, medicine: { text: 'From Medicine', to: 'Medicine' }, calls: { text: 'From Squad', to: 'Squad' }, expiry: { text: 'From Stuff' } };

function sub(r: Reminder): string {
  if (r.from) return r.from;
  const src = r.source ? SOURCE[r.source] : undefined;
  if (src) return src.text;
  if (r.trigger === 'Place') return r.place;
  if (r.trigger === 'Person' && r.person) return `Next time I open ${r.person}`;
  return '';
}

function ReminderRow({ r, first, now }: { r: Reminder; first: boolean; now: Day }) {
  const { c } = useTheme();
  const toggle = useTasks((s) => s.toggleReminder);
  const on = isDoneNow(r, now);
  const s = sub(r);
  const src = r.source ? SOURCE[r.source] : undefined;
  const tick = () => {
    haptic.tap();
    const done = toggle(r.id);
    toast(done ? 'Reminder done.' : 'Reminder reopened.', { action: { label: 'Undo', onPress: () => { toggle(r.id); } } });
  };
  return (
    <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={tick} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${r.title}, ${on ? 'done' : 'not done'}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
        <Check on={on} />
      </Pressable>
      <Pressable onPress={() => go(src?.to ?? 'RemindEdit', src?.to ? undefined : { id: r.id })} accessibilityRole="link" accessibilityLabel={`Open ${r.title}`} style={{ flex: 1, minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T lh={22}>{r.title}</T>
          {s ? <T size={14} lh={19} color="sub">{s}</T> : null}
        </View>
        <T size={15} color="sub" style={{ maxWidth: '40%', textAlign: 'right' }}>{trail(r, now)}</T>
      </Pressable>
    </View>
  );
}

export default function Tasks() {
  const [seg, setSeg] = useState<(typeof SEGS)[number]>('Today');
  const [clearing, setClearing] = useState(false);
  const now = useDayKey();
  const all = useTasks((s) => s.reminders);
  const clearLate = useTasks((s) => s.clearLate);
  const alarmsOn = useAlarms((s) => live(s.alarms).filter((a) => a.on).length);
  const notify = useNotifyStatus();
  const reminders = live(all);
  const sorted = [...reminders].sort((a, b) => dueDate(a, now).localeCompare(dueDate(b, now)) || Number(isDoneNow(a, now)) - Number(isDoneNow(b, now)));
  const late = sorted.filter((r) => lateDays(r, now) > 0);
  const today = sorted.filter((r) => dueDate(r, now) <= now && lateDays(r, now) === 0);
  const rows = seg === 'Today' ? today : seg === 'Upcoming' ? sorted.filter((r) => dueDate(r, now) > now) : sorted.filter((r) => lateDays(r, now) === 0);
  const due = today.filter((r) => !isDoneNow(r, now)).length + late.length;
  const denied = notify.permission === 'denied' || notify.permission === 'blocked';

  return (
    <Screen tab="today" gap={14} header={<Header title="Reminders" sub={due ? `${due} due today. You got this.` : 'All done. You ate.'} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="New reminder" to="RemindEdit" />} />}>
      {denied ? (
        <Card style={{ gap: 8 }}>
          <T w={600}>Notifications are off.</T>
          <T size={14} lh={19} color="sub">Reminders are saved but will not ring.</T>
          <Btn kind="s" label="Open settings" onPress={() => { void openNotifySettings(); }} />
        </Card>
      ) : null}
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      {seg !== 'Upcoming' && late.length ? (
        <Card padH={16} padV={2}>
          <H2 title="Late" right={<T size={15} color="sub" onPress={() => setClearing(true)} accessibilityRole="button" style={{ minHeight: 44, textAlignVertical: 'center' }}>Clear late</T>} />
          {late.map((r, i) => <ReminderRow key={r.id} r={r} first={i === 0} now={now} />)}
        </Card>
      ) : null}
      {rows.length ? (
        <Card padH={16} padV={2}>{rows.map((r, i) => <ReminderRow key={r.id} r={r} first={i === 0} now={now} />)}</Card>
      ) : late.length && seg !== 'Upcoming' ? null : (
        <Card><T color="sub">{seg === 'Upcoming' ? 'Nothing coming up.' : 'Nothing due. Tap + to add one.'}</T></Card>
      )}
      <Group rows={[{ lead: <Lead name="bell" />, title: 'Wake-up calls', trail: `${alarmsOn} on`, to: 'Alarms' }]} />
      <Note>Birthdays, medicine, calls and expiry dates land here by themselves.</Note>
      <ConfirmSheet open={clearing} title="Clear late?" body="Late one-off reminders move to Done. Repeating ones stay." confirmLabel="Clear" onCancel={() => setClearing(false)}
        onConfirm={() => { const n = clearLate(); setClearing(false); toast(n ? `${n} moved to Done.` : 'Nothing to clear.'); }} />
    </Screen>
  );
}
