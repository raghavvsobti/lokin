import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useAlarms } from '@/features/alarms/store';
import { tickHabit } from '@/features/habits/actions';
import { useHabit, useHabits } from '@/features/habits/store';
import { habitCell, habitStreak, isDone, monthScore, nextMilestone, scheduledOn } from '@/features/habits/streak';
import { addDays, daysText, fmtTime, monthCells, restText, today as todayKey } from '@/features/today/dates';
import { Lead, MonthCalendar } from '@/features/today/parts';
import { useToday } from '@/features/today/store';
import { go } from '@/lib/routes';
import { Btn, Card, Flame, Group, Header, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/Habit.dc.html */

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      {typeof value === 'string' ? <T size={26} lh={32} w={700} title em={-0.02}>{value}</T> : value}
      <T size={14} lh={19} color="sub">{label}</T>
    </View>
  );
}

function alarmTrail(habitTime: number, alarmTime: number) {
  const d = habitTime - alarmTime;
  if (d === 0) return 'At start';
  return d > 0 ? `${d} min before` : `${-d} min after`;
}

export default function Habit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const h = useHabit(id);
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const alarm = useAlarms((s) => s.alarms.find((a) => a.habitId === id));
  const now = todayKey();

  if (!h) {
    return <Screen tab="today" header={<Header title="Habit not found" back={{ label: 'The grind', to: 'Routine' }} />}><T color="sub">It may have been deleted.</T></Screen>;
  }

  const n = habitStreak(data, h, modeDays, now);
  const score = monthScore(data, h, modeDays, now);
  const yesterday = addDays(now, -1);
  const canFix = new Date().getHours() < 12 && scheduledOn(h, yesterday, modeDays);
  const fixed = isDone(data, h.id, yesterday);
  const monthSub = (y: number, m: number) => {
    const cells = monthCells(y, m).filter((k): k is string => !!k && k <= now);
    const done = cells.filter((k) => isDone(data, h.id, k)).length;
    const planned = cells.filter((k) => isDone(data, h.id, k) || (scheduledOn(h, k, modeDays) && k !== now)).length;
    const rest = restText(h.days);
    return `${h.short}: ${done} of ${planned} so far.${rest ? ` ${rest}` : ''}`;
  };

  return (
    <Screen tab="today" header={<Header title={h.name} sub={`${daysText(h.days)}, ${fmtTime(h.time)}`} back={{ label: 'The grind', to: 'Routine' }} right={<NavBtn label="Edit" onPress={() => go('HabitAdd', { id: h.id })} />} />}>
      <Card>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Stat label="days now" value={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Flame size={34} lit={isDone(data, h.id, now)} />
              <T size={26} lh={32} w={700} title em={-0.02}>{String(n)}</T>
            </View>
          } />
          <Stat label="best" value={String(Math.max(h.best, n))} />
          <Stat label="this month" value={`${score.pct}%`} />
        </View>
      </Card>

      <MonthCalendar sub={monthSub} cell={(k) => habitCell(data, h, k, modeDays, now)} />

      <Group rows={[
        { lead: <Lead name="bell" />, title: 'Alarm', trail: alarm ? (alarm.on ? alarmTrail(h.time, alarm.minutes) : 'Off') : 'Add', onPress: () => go('AlarmEdit', alarm ? { id: alarm.id } : { habit: h.id }), to: 'AlarmEdit' },
        { lead: <Lead name="clock" />, title: 'Missed a tap?', sub: 'Fix yesterday until noon', trail: canFix ? (fixed ? 'Ticked' : 'Tick yesterday') : undefined, onPress: canFix ? () => tickHabit(h.id, yesterday) : undefined },
      ]} />

      <Btn label={`See day ${nextMilestone(n)}`} onPress={() => go('Celebrate', { id: h.id, n: String(nextMilestone(n)) })} />
    </Screen>
  );
}
