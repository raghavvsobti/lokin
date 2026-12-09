import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { useAlarmSync } from '@/features/alarms/sync';
import { tickHabit } from '@/features/habits/actions';
import { useHabits, type Habit } from '@/features/habits/store';
import { dayState, habitStreak, isDone, mainStreak, scheduledOn } from '@/features/habits/streak';
import { isDoneNow, dueDate, useTasks } from '@/features/tasks/store';
import { fmtTime, longDate, today as todayKey } from '@/features/today/dates';
import { useNextEvent } from '@/features/today/next';
import { useNotes } from '@/features/notes/store';
import { Lead } from '@/features/today/parts';
import { MODE_CHIP, useMode, useToday } from '@/features/today/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Card, Flame, Group, Icon, IconBtn, Screen, Section, T, TabHeader, type RowSpec } from '@/ui';

/** Artboard: design/screens/Main.dc.html */

function StreakChip({ n, lit }: { n: number; lit: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => go('Streak')} accessibilityRole="link" accessibilityLabel="Open streak"
      style={({ pressed }) => ({ height: 44, paddingLeft: 8, paddingRight: 12, borderRadius: 22, backgroundColor: c.fill, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
      <Flame size={26} lit={lit} inner={lit ? undefined : c.card} />
      <T w={700}>{String(n)}</T>
    </Pressable>
  );
}

function HabitRow({ h, on, days, first, last }: { h: Habit; on: boolean; days: number; first: boolean; last: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => tickHabit(h.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${h.name}, ${fmtTime(h.time)}`}
      style={{ height: 54, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <T size={15} color="sub" style={{ width: 72, textAlign: 'right' }} numberOfLines={1}>{fmtTime(h.time)}</T>
      <View style={{ width: 28, height: 54, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 13, top: first ? 27 : 0, bottom: last ? 27 : 0, width: 2, backgroundColor: on ? c.tint : c.line }} />
        <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? c.tint : c.sub, backgroundColor: on ? c.tint : c.card, alignItems: 'center', justifyContent: 'center' }}>
          {on ? <Icon name="check" size={18} color="#1d1d1f" sw={2.4} /> : null}
        </View>
      </View>
      <T w={600} style={{ flex: 1 }}>{h.name}</T>
      <View accessibilityLabel={`${days} day streak`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Flame size={24} lit={on} />
        <T w={600} color={on ? 'ink' : 'sub'} style={{ minWidth: 22 }}>{String(days)}</T>
      </View>
    </Pressable>
  );
}

export default function Main() {
  const { c } = useTheme();
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const mode = useMode();
  const todos = useTasks((s) => s.todos);
  const reminders = useTasks((s) => s.reminders);
  const event = useNextEvent();
  const notes = useNotes((s) => s.notes.filter((n) => !n.deletedAt).length);
  const now = todayKey();

  useEffect(() => { useHabits.getState().settle(useToday.getState().modeDays); }, []);

  const list = data.habits.filter((h) => scheduledOn(h, now, modeDays));
  const done = list.filter((h) => isDone(data, h.id, now)).length;
  const lit = dayState(data, now, modeDays) === 'lit';
  const streak = mainStreak(data, modeDays, now).n;
  useAlarmSync(lit);

  const open = todos.filter((t) => !t.done).length;
  const dueToday = reminders.filter((r) => !isDoneNow(r, now) && dueDate(r, now) <= now).length;

  const rows: RowSpec[] = [];
  if (event) rows.push({ lead: <Lead name="cal" />, title: event.title, sub: event.when, to: 'Calendar' });
  rows.push(
    { lead: <Lead name="tick" />, title: 'Tasks', sub: 'Things to finish', trail: `${open} open`, to: 'Todo' },
    { lead: <Lead name="bell" />, title: 'Reminders', sub: 'Things to remember', trail: `${dueToday} today`, to: 'Tasks' },
    { lead: <Lead name="pen" />, title: 'Notes', trail: String(notes), to: 'Notes' },
  );

  return (
    <Screen tab="today" header={
      <TabHeader
        title="Today"
        mid={<><StreakChip n={streak} lit={lit} /><IconBtn icon="plus" label="Quick add" to="QuickAdd" /></>}
        sub={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4 }}>
            <T size={15} lh={20} color="sub">{`${longDate(now)}.`}</T>
            <Pressable onPress={() => go('Modes')} accessibilityRole="link" style={{ height: 28, paddingHorizontal: 10, borderRadius: 14, backgroundColor: c.fill, justifyContent: 'center' }}>
              <T size={14} lh={18} w={600}>{MODE_CHIP[mode]}</T>
            </Pressable>
          </View>
        }
        right={
          <Pressable onPress={() => go('Routine')} accessibilityRole="link" accessibilityLabel="Open routine" style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <T size={34} lh={40} w={700} title em={-0.02}>{String(done)}</T>
            <T size={15} lh={20} color="sub">{` of ${list.length}`}</T>
          </Pressable>
        }
      />
    }>
      <Card padH={0} padV={8} style={{ paddingLeft: 8, paddingRight: 16 }}>
        {list.length ? list.map((h, i) => (
          <HabitRow key={h.id} h={h} on={isDone(data, h.id, now)} days={habitStreak(data, h, modeDays, now)} first={i === 0} last={i === list.length - 1} />
        )) : <T color="sub" style={{ padding: 8 }}>{mode === 'Normal' ? 'Rest day. Nothing planned.' : `${MODE_CHIP[mode]}. Habits are paused.`}</T>}
      </Card>
      <Section title="Next up" />
      <Group rows={rows} />
    </Screen>
  );
}
