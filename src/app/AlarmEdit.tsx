import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { deleteAlarm, saveAlarm } from '@/features/alarms/actions';
import { newAlarm, SNOOZES, SOUNDS, STYLES, useAlarms, type Alarm, type AlarmStyle } from '@/features/alarms/store';
import { useHabit } from '@/features/habits/store';
import { tap } from '@/features/habits/actions';
import { daysCount, type Days } from '@/features/today/dates';
import { TimeCard } from '@/features/today/parts';
import { back } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Group, Header, NameCard, NavBtn, Screen, Seg, Toggles } from '@/ui';

/** Artboard: design/screens/AlarmEdit.dc.html. New and edit alarm. */

const cycle = <V,>(list: readonly V[], v: V) => list[(list.indexOf(v) + 1) % list.length];

export default function AlarmEdit() {
  const { id, habit: habitId } = useLocalSearchParams<{ id?: string; habit?: string }>();
  const stored = useAlarms((s) => s.alarms.find((a) => a.id === id));
  const habit = useHabit(habitId ?? stored?.habitId);
  const [a, setA] = useState<Omit<Alarm, 'id'>>(() => {
    if (stored) { const { id: _id, ...rest } = stored; return rest; }
    if (habit) return newAlarm({ label: habit.name, minutes: (habit.time - 10 + 1440) % 1440, days: [...habit.days], style: 'Notification', habitId: habit.id });
    return newAlarm({ label: '' });
  });
  const set = (p: Partial<Alarm>) => setA((x) => ({ ...x, ...p }));
  const interval = a.kind === 'interval';
  const hasDays = a.kind === 'time';
  const sum = interval ? `Every ${a.gap ?? 90} min` : hasDays ? (a.days.some(Boolean) ? daysCount(a.days) : 'Off') : a.kind === 'recap' ? 'Every Sunday' : 'Every day';

  const save = async () => {
    const label = a.label.trim() || 'Alarm';
    back('Alarms');
    await saveAlarm({ ...a, label, on: hasDays ? a.days.some(Boolean) && a.on : a.on, id: stored?.id });
  };

  return (
    <Screen tab="today" gap={12} header={<Header title={stored || habit ? a.label || 'Alarm' : 'New alarm'} sub={sum} back={{ label: 'Wake-up calls', to: 'Alarms' }} right={<NavBtn label="Save" onPress={save} />} />}>
      {!stored && !habit ? <NameCard label="Alarm" value={a.label} onChangeText={(v) => set({ label: v })} placeholder="Wake up" bg={HERO.lime} multiline={false} /> : null}
      {interval ? (
        <TimeCard big minutes={a.gap ?? 90} step={15} label={(m) => `${m} min`} onMinutes={(m) => set({ gap: Math.min(240, Math.max(30, m)) })} />
      ) : (
        <TimeCard big minutes={a.minutes} onMinutes={(m) => set({ minutes: m })} days={hasDays ? a.days : undefined} onDays={hasDays ? (d: Days) => set({ days: d }) : undefined} />
      )}
      <Seg options={STYLES} value={a.style} onChange={(v: AlarmStyle) => set({ style: v })} />
      <Toggles minH={54} rows={[
        { title: 'Vibrate', on: a.vibrate, onChange: (v) => { tap(); set({ vibrate: v }); } },
        { title: 'Ring until I tick it', on: a.ringUntilTicked, onChange: (v) => set({ ringUntilTicked: v }) },
        { title: 'Ring in quiet hours', on: a.quietHours, onChange: (v) => set({ quietHours: v }) },
        { title: 'Skip on holidays', on: a.skipHolidays, onChange: (v) => set({ skipHolidays: v }) },
      ]} />
      <Group rows={[
        { title: 'Sound', trail: a.sound, onPress: () => set({ sound: cycle<string>(SOUNDS, a.sound) }) },
        { title: 'Snooze', trail: a.snooze, onPress: () => set({ snooze: cycle<string>(SNOOZES, a.snooze) }) },
      ]} />
      {stored ? <Btn kind="s" label="Delete alarm" color="danger" onPress={() => { back('Alarms'); deleteAlarm(stored); }} /> : null}
    </Screen>
  );
}
