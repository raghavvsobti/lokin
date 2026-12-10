import '@/features';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { tickHabit } from '@/features/habits/actions';
import { useHabits, type Habit } from '@/features/habits/store';
import { dayState, habitStreak, isDone, mainStreak, scheduledOn } from '@/features/habits/streak';
import { FirstContent } from '@/app/First';
import { candidates, pickOne, type OneThing } from '@/features/today/oneThing';
import { OneThingSheet } from '@/features/today/OneThingSheet';
import { Lead } from '@/features/today/parts';
import { MODE_CHIP, useMode, useToday } from '@/features/today/store';
import { haptic } from '@/lib/haptics';
import { useStoreHealth } from '@/lib/registry';
import { formatDay, formatTime, litres, plural, relDay } from '@/lib/format';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { addDays, minOf, now as nowMs, useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Card, DayRing, EmptyState, Flame, Group, Icon, IconBtn, Screen, Section, T, TabHeader, toast, useShake, type RowSpec } from '@/ui';

/** Artboard: design/screens/Main.dc.html */

function StreakChip({ n, lit }: { n: number; lit: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => go('Streak')} accessibilityRole="link" accessibilityLabel={`Streak, ${plural(n, 'day')}, ${lit ? 'lit' : 'not lit'}`}
      style={({ pressed }) => ({ height: 44, paddingLeft: 8, paddingRight: 12, borderRadius: 22, backgroundColor: c.fill, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
      <Flame size={26} lit={lit} inner={lit ? undefined : c.card} />
      <T w={700}>{String(n)}</T>
    </Pressable>
  );
}

function HabitRow({ h, on, days, first, last, onPress }: { h: Habit; on: boolean; days: number; first: boolean; last: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${h.name}, ${formatTime(h.time)}, ${plural(days, 'day')} streak`}
      style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <T size={15} color="sub" style={{ width: 72, textAlign: 'right' }}>{formatTime(h.time)}</T>
      <View style={{ width: 28, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 13, top: first ? 27 : 0, bottom: last ? 27 : 0, width: 2, backgroundColor: on ? c.tint : c.line }} />
        <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? c.tint : c.sub, backgroundColor: on ? c.tint : c.card, alignItems: 'center', justifyContent: 'center' }}>
          {on ? <Icon name="check" size={18} color="#1d1d1f" sw={2.4} /> : null}
        </View>
      </View>
      <T w={600} style={{ flex: 1, paddingVertical: 6 }}>{h.name}</T>
      <View accessibilityLabel={`${days} day streak`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Flame size={24} lit={on} />
        <T w={600} color={on ? 'ink' : 'sub'} style={{ minWidth: 22 }}>{String(days)}</T>
      </View>
    </Pressable>
  );
}

export default function Main() {
  const { c } = useTheme();
  const now = useDayKey();
  const data = useHabits();
  const modeDays = useToday((s) => s.modeDays);
  const mode = useMode();
  const event = useStat('calendar.nextEvent');
  const doses = useStat('medicine.dueToday');
  const open = useStat('tasks.openCount') ?? 0;
  const dueToday = useStat('tasks.remindersDueToday') ?? 0;
  const waterMl = useStat('water.todayMl');
  const goalMl = useStat('water.goalMl');
  const overdue = useStat('squad.overdueCalls');
  const pages = useStat('journal.pageDays', { from: now, to: now });
  const unreadable = useStoreHealth().habits === 'readonly';

  const list = data.habits.filter((h) => scheduledOn(h, now, modeDays)).sort((a, b) => a.time - b.time || a.order - b.order);
  const done = list.filter((h) => isDone(data, h.id, now)).length;
  const lit = dayState(data, now, modeDays) === 'lit';
  const streak = mainStreak(data, modeDays, now).n;
  const target = data.target;
  const counting = list.filter((h) => h.counts).length;
  const lights = target !== 'all' && target < counting ? (lit ? 'Flame lit. The rest is a bonus.' : `Do ${target} to light your flame.`) : null;

  // One thing: shake the phone, or tap the row, and lokin picks one small thing to do now.
  const [one, setOne] = useState<{ open: boolean; n: number }>({ open: false, n: 0 });
  const things = candidates({
    nowMin: minOf(nowMs()),
    habits: list.filter((h) => !isDone(data, h.id, now)).map((h) => ({ id: h.id, name: h.name, time: h.time })),
    waterMl, goalMl,
    dosesLeft: doses ? doses.reduce((k, d) => k + Math.max(0, d.planned - d.taken), 0) : 0,
    overdueCalls: (overdue ?? []).map((o) => o.name),
    openTasks: open,
  });
  const openOne = useCallback(() => { haptic.select(); setOne((o) => (o.open ? { open: true, n: o.n + 1 } : { open: true, n: 0 })); }, []);
  useShake(openOne, data.habits.length > 0 && !unreadable);

  if (unreadable) {
    // The saved habits could not be read. Nothing is written until they can be (the store is read-only).
    return (
      <Screen tab="today" header={<TabHeader title="Today" />}>
        <Card><EmptyState icon="today" title="Couldn't load your data. Try again." action={{ label: 'Retry', onPress: () => { void useHabits.persist.rehydrate(); } }} /></Card>
      </Screen>
    );
  }

  const press = (h: Habit) => {
    const wasLit = lit;
    const r = tickHabit(h.id, now);
    if (r && r.on && !wasLit && dayState(useHabits.getState(), now, modeDays) === 'lit') haptic.success();
    if (r && !r.on && wasLit && dayState(useHabits.getState(), now, modeDays) !== 'lit') {
      toast('Flame unlit.', { action: { label: 'Undo', onPress: () => { tickHabit(h.id, now); } } });
    }
  };

  const rows: RowSpec[] = [];
  // Next event today or tomorrow only (spec 9).
  if (event && event.day <= addDays(now, 1)) {
    const when = event.time === null ? (event.day === now ? 'All day' : `${relDay(event.day, now)}, all day`) : event.day === now ? formatTime(event.time) : `${relDay(event.day, now)}, ${formatTime(event.time)}`;
    rows.push({ lead: <Lead name="cal" />, title: event.title, sub: when, to: 'Calendar' });
  }
  rows.push(
    { lead: <Lead name="tick" />, title: 'Tasks', sub: 'Things to finish', trail: `${open} open`, to: 'Todo' },
    { lead: <Lead name="bell" />, title: 'Reminders', sub: 'Things to remember', trail: `${dueToday} today`, to: 'Tasks' },
  );
  if (waterMl !== null && goalMl) rows.push({ lead: <Lead name="cup" />, title: 'Water', trail: `${litres(waterMl).replace(' L', '')} of ${litres(goalMl)}`, to: 'Water' });
  const doOne = (p: OneThing) => {
    setOne({ open: false, n: 0 });
    if (p.kind === 'habit' && p.id) {
      const h = list.find((x) => x.id === p.id);
      if (h) press(h);
    } else if (p.to) go(p.to);
  };
  const dosesLeft = doses ? doses.reduce((k, d) => k + Math.max(0, d.planned - d.taken), 0) : 0;
  if (dosesLeft > 0) rows.push({ lead: <Lead name="pill" />, title: 'Medicine', trail: `${plural(dosesLeft, 'dose')} left today`, to: 'Medicine' });
  if (overdue && overdue.length > 0) rows.push({ lead: <Lead name="call" />, title: 'Calls', sub: `${overdue.length} overdue`, to: 'Squad' });
  rows.push({ lead: <Lead name="pen" />, title: 'Journal', sub: pages && pages.length ? 'Written today' : 'Write today’s page', to: 'Journal' });
  // A total note count says nothing about today (absurd item 21): the row has no trail.
  rows.push({ lead: <Lead name="pen" />, title: 'Notes', to: 'Notes' });

  return (
    <Screen tab="today" header={
      <TabHeader
        title="Today"
        mid={<><StreakChip n={streak} lit={lit} /><IconBtn icon="plus" label="Quick add" to="QuickAdd" /></>}
        sub={
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4, rowGap: 4 }}>
            <T size={15} lh={20} color="sub">{`${formatDay(now, 'long')}.`}</T>
            <Pressable onPress={() => go('Modes')} accessibilityRole="link" accessibilityLabel={`Day mode, ${MODE_CHIP[mode]}`} hitSlop={8} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, backgroundColor: c.fill }}><T size={14} lh={18} w={600}>{MODE_CHIP[mode]}</T></View>
            </Pressable>
            {lights ? <T size={15} lh={20} color="sub">{lights}</T> : null}
          </View>
        }
        right={
          data.habits.length === 0 ? null : (
            <Pressable onPress={() => go('Routine')} accessibilityRole="link" accessibilityLabel={`${done} of ${list.length} done, open routine`} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
              <DayRing size={68} done={done} total={list.length}>
                <T size={24} lh={26} w={800} title em={-0.02}>{String(done)}</T>
                <T size={12} lh={14} color="sub">{` of ${list.length}`}</T>
              </DayRing>
            </Pressable>
          )
        }
      />
    }>
      {data.habits.length === 0 ? (
        <FirstContent />
      ) : (
        <Card padH={0} padV={8} style={{ paddingLeft: 8, paddingRight: 16 }}>
          {list.length ? list.map((h, i) => (
            <HabitRow key={h.id} h={h} on={isDone(data, h.id, now)} days={habitStreak(data, h, modeDays, now)} first={i === 0} last={i === list.length - 1} onPress={() => press(h)} />
          )) : <T color="sub" style={{ padding: 8 }}>{mode === 'Normal' ? 'Rest day. Nothing planned.' : `${MODE_CHIP[mode]}. Habits are paused.`}</T>}
        </Card>
      )}
      {data.habits.length > 0 ? (
        <Group rows={[{ lead: <Icon d='<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>' />, title: 'Pick one thing for me', sub: 'Or shake your phone', onPress: openOne }]} />
      ) : null}
      <Section title="Next up" />
      <Group rows={rows} />
      <OneThingSheet open={one.open} pick={pickOne(things, one.n)} more={things.length > 1} onClose={() => setOne({ open: false, n: 0 })} onDo={doOne} onAnother={() => { haptic.select(); setOne((o) => ({ open: true, n: o.n + 1 })); }} />
    </Screen>
  );
}
