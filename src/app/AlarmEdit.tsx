import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { deleteAlarm, restoreAlarm, saveAlarm, testAlarm } from '@/features/alarms/actions';
import { newAlarm, snoozeFrom, snoozeLabel, SNOOZES, STYLES, useAlarms, type Alarm, type AlarmStyle, type NewAlarm } from '@/features/alarms/store';
import { useHabit } from '@/features/habits/store';
import { daysCount, type Days } from '@/features/today/dates';
import { TimeCard } from '@/features/today/parts';
import { formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useNotifyStatus } from '@/lib/notify';
import { back } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Checks, ConfirmSheet, EmptyState, Group, Header, NameCard, NavBtn, Screen, Seg, Sheet, T, TimeField, Toggles, toast } from '@/ui';

/** Artboard: design/screens/AlarmEdit.dc.html. New and edit alarm. */

export default function AlarmEdit() {
  const { id, habit: habitId } = useLocalSearchParams<{ id?: string; habit?: string }>();
  const stored = useAlarms((s) => s.alarms.find((a) => a.id === id && a.deletedAt === null));
  const habit = useHabit(habitId ?? stored?.habitId ?? undefined);
  const notify = useNotifyStatus();
  const [a, setA] = useState<NewAlarm>(() => {
    if (stored) { const { id: _i, createdAt: _c, updatedAt: _u, deletedAt: _d, ...rest } = stored; return rest; }
    if (habit) return newAlarm({ label: habit.name, timeMin: (habit.time - 10 + 1440) % 1440, days: [...habit.days], habitId: habit.id, ping: 'habit', to: 'Main' });
    return newAlarm();
  });
  const [snooze, setSnooze] = useState(false);
  const [asking, setAsking] = useState<'delete' | 'discard' | null>(null);
  const [dirty, setDirty] = useState(false);
  const set = (p: Partial<NewAlarm>) => { setDirty(true); setA((x) => ({ ...x, ...p })); };

  if (id && !stored) {
    return (
      <Screen tab="today" header={<Header title="Alarm" back={{ label: 'Wake-up calls', to: 'Alarms' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Alarms') }} />
      </Screen>
    );
  }

  const interval = a.kind === 'interval';
  const hasDays = a.kind === 'time';
  const gap = a.gapMin ?? 90;
  const end = a.endMin ?? 1200;
  const badInterval = interval && (end <= a.timeMin || gap < 15);
  const noDays = hasDays && !a.days.some(Boolean);
  const sum = interval ? `Every ${gap} min` : hasDays ? (noDays ? 'Off' : daysCount(a.days)) : 'Every day';
  const ok = !badInterval && !noDays;
  const needsPermission = notify.permission !== 'granted';

  const save = async () => {
    if (!ok) return;
    await saveAlarm({ ...a, label: a.label.trim() || 'Alarm', id: stored?.id });
    if (needsPermission && a.on) toast('Saved. It will not ring until you allow notifications.');
    back('Alarms');
  };
  const del = async () => {
    if (!stored) return;
    setAsking(null);
    await deleteAlarm(stored.id);
    toast('Alarm deleted.', { action: { label: 'Undo', onPress: () => { void restoreAlarm(stored.id); } } });
    back('Alarms');
  };
  const test = async () => {
    haptic.tap();
    await testAlarm(a as Pick<Alarm, 'label' | 'style' | 'vibrate' | 'to'>);
    toast(needsPermission ? 'Notifications are off, so the test will not ring.' : 'A test will ring in about 10 seconds.');
  };
  const cancel = () => (dirty && !stored ? setAsking('discard') : back('Alarms'));

  return (
    <Screen tab="today" gap={12} header={<Header title={stored || habit ? a.label || 'Alarm' : 'New alarm'} sub={sum} back={{ label: 'Wake-up calls', to: 'Alarms' }} onBack={cancel} right={<NavBtn label="Save" onPress={ok ? () => { void save(); } : undefined} />} />}>
      {!stored && !habit ? <NameCard label="Alarm" value={a.label} onChangeText={(v) => set({ label: v.slice(0, 40) })} placeholder="Wake up" bg={HERO.lime} multiline={false} /> : null}
      {interval ? (
        <>
          <TimeField label="Start" value={a.timeMin} onChange={(m) => set({ timeMin: m })} minuteStep={5} />
          <TimeField label="End" value={end} onChange={(m) => set({ endMin: m })} minuteStep={5} />
          <TimeCard big minutes={gap} step={15} label={(m) => `${m} min`} onMinutes={(m) => set({ gapMin: Math.min(240, Math.max(15, m)) })} />
          {badInterval ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }}>End must be after start.</T> : null}
        </>
      ) : (
        <>
          <TimeCard big minutes={a.timeMin} label={formatTime} onMinutes={(m) => set({ timeMin: m })} days={hasDays ? a.days : undefined} onDays={hasDays ? (d: Days) => set({ days: d }) : undefined} />
          <TimeField label="Time" value={a.timeMin} onChange={(m) => set({ timeMin: m })} minuteStep={5} />
          {noDays ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }}>Pick at least one day</T> : null}
        </>
      )}
      <Seg options={STYLES} value={a.style} onChange={(v: AlarmStyle) => set({ style: v })} />
      <Toggles minH={54} rows={[
        { title: 'Vibrate', on: a.vibrate, onChange: (v) => { haptic.tap(); set({ vibrate: v }); } },
        { title: 'Ring again until I tick it', on: a.ringUntilTicked, onChange: (v) => set({ ringUntilTicked: v }) },
        { title: 'Ring in quiet hours', on: a.quietHours, onChange: (v) => set({ quietHours: v }) },
        { title: 'Skip on holidays', on: a.skipHolidays, onChange: (v) => set({ skipHolidays: v }) },
      ]} />
      <Group rows={[{ title: 'Snooze', trail: snoozeLabel(a.snooze), onPress: () => setSnooze(true) }]} />
      <Btn kind="s" label="Test this alarm" onPress={() => { void test(); }} />
      {stored ? <Btn kind="s" label="Delete alarm" color="danger" onPress={() => setAsking('delete')} /> : null}

      <Sheet open={snooze} onClose={() => setSnooze(false)} title="Snooze">
        <Checks rows={SNOOZES.map((o) => ({ title: o, on: o === snoozeLabel(a.snooze), onChange: () => { set({ snooze: snoozeFrom(o) }); setSnooze(false); } }))} />
      </Sheet>
      <ConfirmSheet open={asking === 'delete'} title="Delete this alarm?" body={stored?.habitId ? 'This habit loses its alarm.' : 'You can undo for a few seconds.'} confirmLabel="Delete" danger onConfirm={() => { void del(); }} onCancel={() => setAsking(null)} />
      <ConfirmSheet open={asking === 'discard'} title="Discard this alarm?" confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setAsking(null); back('Alarms'); }} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
