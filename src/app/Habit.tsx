import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useAlarms } from '@/features/alarms/store';
import { canFixYesterday, skipHabit, tickHabit, unskipHabit } from '@/features/habits/actions';
import { useHabit, useHabits } from '@/features/habits/store';
import { rangeText } from '@/features/habits/timeline';
import { habitBest, habitCell, habitStreak, isDone, isSkipped, monthScore, nextMilestone, scheduledOn } from '@/features/habits/streak';
import { daysText, monthCells, restText } from '@/features/today/dates';
import { Lead, MonthCalendar } from '@/features/today/parts';
import { useToday } from '@/features/today/store';
import { formatTime, plural } from '@/lib/format';
import { back, go } from '@/lib/routes';
import { addDays, minOf, useDayKey, useNow } from '@/lib/time';
import { FlameGlow } from '@/features/glow/FlameGlow';
import { Btn, Card, EmptyState, Group, Header, NavBtn, Screen, T, toast } from '@/ui';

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
  if (d === 0) return 'Rings at start time';
  return d > 0 ? `${d} min before` : `${-d} min after`;
}

export default function Habit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const at = useNow();
  const h = useHabit(id);
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const alarm = useAlarms((s) => s.alarms.find((a) => a.habitId === id && a.deletedAt === null));
  const now = useDayKey();

  if (!h) {
    return (
      <Screen tab="today" header={<Header title="Habit" back={{ label: 'The grind', to: 'Routine' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Routine') }} />
      </Screen>
    );
  }

  const n = habitStreak(data, h, modeDays, now);
  const score = monthScore(data, h, modeDays, now);
  const yesterday = addDays(now, -1);
  const canFix = canFixYesterday(h.id, minOf(at));
  const fixed = isDone(data, h.id, yesterday);
  const best = habitBest(data, h, modeDays, now);
  const todayDone = isDone(data, h.id, now);
  const todayPlanned = scheduledOn(h, now, modeDays);
  const skipped = isSkipped(data, h.id, now);
  const fixYesterday = () => {
    tickHabit(h.id, yesterday, false);
    toast(fixed ? 'Yesterday unticked.' : 'Yesterday ticked.', { action: { label: 'Undo', onPress: () => { tickHabit(h.id, yesterday, false); } } });
  };
  const monthSub = (y: number, m: number) => {
    const cells = monthCells(y, m).filter((k): k is string => !!k && k <= now);
    const done = cells.filter((k) => isDone(data, h.id, k)).length;
    const planned = cells.filter((k) => isDone(data, h.id, k) || (scheduledOn(h, k, modeDays) && k !== now)).length;
    const rest = restText(h.days);
    return `${h.short}: ${done} of ${planned} so far.${rest ? ` ${rest}` : ''}`;
  };

  return (
    <Screen tab="today" header={<Header title={h.name} sub={`${daysText(h.days)}, ${rangeText(h)}`} back={{ label: 'The grind', to: 'Routine' }} right={<NavBtn label="Edit" onPress={() => go('HabitAdd', { id: h.id })} />} />}>
      <Card>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Stat label="days now" value={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <FlameGlow size={34} lit={todayDone} />
              <T size={26} lh={32} w={700} title em={-0.02}>{String(n)}</T>
            </View>
          } />
          <Stat label="best" value={String(best)} />
          <Stat label="this month" value={score.pct === null ? 'No data' : `${score.pct}%`} />
        </View>
      </Card>

      {todayPlanned ? <Btn label={todayDone ? 'Ticked today. Tap to undo' : 'Tick today'} kind={todayDone ? 's' : undefined} onPress={() => { tickHabit(h.id, now); }} /> : null}
      {todayPlanned && !todayDone ? (
        <Btn label={skipped ? 'Skipped today. Undo skip' : 'Skip today'} kind="s" onPress={() => {
          if (skipped) { unskipHabit(h.id); return; }
          skipHabit(h.id);
          toast(`Skipped ${h.name} for today.`, { action: { label: 'Undo', onPress: () => unskipHabit(h.id) } });
        }} />
      ) : null}
      {skipped ? <T size={14} lh={19} color="sub" center>Skipped days do not count as missed. Your streak holds.</T> : null}
      {todayPlanned && !todayDone && !skipped ? <T size={14} lh={19} color="sub" center>Sick or away? Skip today. It will not count as missed.</T> : null}

      <MonthCalendar sub={monthSub} cell={(k) => habitCell(data, h, k, modeDays, now)} />

      <Group rows={[
        { lead: <Lead name="bell" />, title: 'Alarm', sub: alarm && alarm.on ? alarmTrail(h.time, alarm.timeMin) : undefined, trail: alarm ? (alarm.on ? formatTime(alarm.timeMin) : 'Off') : 'Add', onPress: () => go('AlarmEdit', alarm ? { id: alarm.id } : { habit: h.id }), chevron: true },
        { lead: <Lead name="clock" />, title: 'Missed a tap?', sub: 'Fix yesterday until noon', trail: canFix ? (fixed ? 'Ticked' : 'Tick yesterday') : undefined, onPress: canFix ? fixYesterday : undefined },
      ]} />

      <T size={14} lh={19} color="sub" center>{`Day ${nextMilestone(n)} is ${plural(Math.max(0, nextMilestone(n) - n), 'day')} away.`}</T>
    </Screen>
  );
}
