import { useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { tickHabit } from '@/features/habits/actions';
import { DragRows } from '@/features/habits/DragRows';
import { phases } from '@/features/habits/span';
import { useHabits } from '@/features/habits/store';
import { dayState, habitStreak, isDone, isPaused, isSkipped, scheduledOn } from '@/features/habits/streak';
import { dayLine, markerIndex, rangeText } from '@/features/habits/timeline';
import { NowMarker, TimelineRow } from '@/features/habits/Timeline';
import { daysText } from '@/features/today/dates';
import { useToday } from '@/features/today/store';
import { formatTime, plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { minOf, useDayKey, useNow } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Card, EmptyState, Group, Header, Hero, IconBtn, Note, Screen, Section, T, Track } from '@/ui';

/** Artboard: design/screens/Routine.dc.html */

export default function Routine() {
  const habits = useHabits((s) => s.habits);
  const archived = useHabits((s) => s.archived);
  const ticks = useHabits((s) => s.ticks);
  const skips = useHabits((s) => s.skips);
  const snapshots = useHabits((s) => s.snapshots);
  const target = useHabits((s) => s.target);
  const move = useHabits((s) => s.move);
  const restore = useHabits((s) => s.restore);
  const modes = useToday((s) => s.modeDays);
  const day = useDayKey();
  const nowMin = minOf(useNow());
  const [reorder, setReorder] = useState(false);
  const hist = useMemo(() => ({ habits, ticks, skips, snapshots, target }), [habits, ticks, skips, snapshots, target]);

  const moveAnnounced = (from: number, to: number) => {
    move(from, to);
    const name = habits[from]?.name;
    if (name) AccessibilityInfo.announceForAccessibility(`${name} moved to ${to + 1} of ${habits.length}.`);
  };

  const { today, off } = useMemo(() => {
    const plan = habits.filter((h) => scheduledOn(h, day, modes));
    const skipped = new Set(plan.filter((h) => isSkipped(hist, h.id, day)).map((h) => h.id));
    return {
      today: plan.filter((h) => !skipped.has(h.id)).sort((a, b) => a.time - b.time || a.order - b.order),
      off: habits.filter((h) => !scheduledOn(h, day, modes) || skipped.has(h.id)),
    };
  }, [habits, hist, day, modes]);
  const doneIds = useMemo(() => new Set(today.filter((h) => isDone(hist, h.id, day)).map((h) => h.id)), [today, hist, day]);
  const phase = useMemo(() => phases(today, doneIds, nowMin), [today, doneIds, nowMin]);
  const lit = dayState(hist, day, modes) === 'lit';
  const mark = markerIndex(today, nowMin);

  const reason = (h: (typeof habits)[number]) => {
    if (isSkipped(hist, h.id, day)) return 'Skipped today';
    if (isPaused(h, day, modes)) return `Paused today by ${modes[day]} mode`;
    if (day < h.activeFrom) return 'Starts later';
    return `Not today. ${daysText(h.days)}`;
  };

  const tick = (id: string) => {
    const was = dayState(useHabits.getState(), day, modes) === 'lit';
    const r = tickHabit(id, day);
    if (r?.on && !was && dayState(useHabits.getState(), day, modes) === 'lit') haptic.success();
  };

  const header = <Header title="The grind" sub={plural(habits.length, 'habit')} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="Add habit" to="HabitAdd" />} />;

  if (habits.length === 0) {
    return (
      <Screen tab="today" header={header}>
        <Card><EmptyState icon="today" title="No habits yet. Add your first one." action={{ label: 'Add a habit', to: 'HabitAdd' }} /></Card>
        {archived.length ? <ArchivedList archived={archived} restore={restore} /> : null}
      </Screen>
    );
  }

  if (reorder) {
    return (
      <Screen tab="today" header={header}>
        <DragRows
          items={habits.map((h) => {
            const sub = [daysText(h.days), isPaused(h, day, modes) ? 'Paused today' : null, h.counts ? null : 'Not counted'].filter(Boolean).join('. ');
            const skipped = isSkipped(hist, h.id, day);
            return { key: h.id, title: h.name, sub, trail: skipped ? 'Skipped' : formatTime(h.time), dim: skipped, label: `${h.name}, ${sub}, ${formatTime(h.time)}`, onPress: () => go('Habit', { id: h.id }) };
          })}
          onMove={moveAnnounced}
          footer={() => <Btn label="Done" onPress={() => setReorder(false)} />}
        />
        {archived.length ? <ArchivedList archived={archived} restore={restore} /> : null}
      </Screen>
    );
  }

  return (
    <Screen tab="today" header={header}>
      <Hero bg={HERO.pop}>
        <View accessible accessibilityLabel={`${doneIds.size} of ${today.length} done. ${dayLine(today, phase, nowMin, lit)}`} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <T size={44} lh={48} w={800} title em={-0.02}>{`${doneIds.size} of ${today.length}`}</T>
            <T size={15} lh={20}>done today</T>
          </View>
          <Track pct={today.length ? (doneIds.size / today.length) * 100 : 0} h={8} />
          <T size={16} lh={21} w={600}>{dayLine(today, phase, nowMin, lit)}</T>
        </View>
      </Hero>

      {today.length ? (
        <View>
          {today.map((h, i) => (
            <View key={h.id}>
              {i === mark ? <NowMarker nowMin={nowMin} first={i === 0} last={false} /> : null}
              <TimelineRow h={h} phase={phase.get(h.id) ?? 'later'} nowMin={nowMin} days={habitStreak(hist, h, modes, day)}
                first={i === 0 && mark !== 0} last={i === today.length - 1 && mark !== today.length}
                onTick={() => tick(h.id)} onOpen={() => go('Habit', { id: h.id })} />
            </View>
          ))}
          {mark === today.length ? <NowMarker nowMin={nowMin} first={false} last /> : null}
        </View>
      ) : null}

      {off.length ? (
        <>
          <Section title="Not today" />
          <Group rows={off.map((h) => ({ key: h.id, title: h.name, sub: reason(h), trail: formatTime(h.time), onPress: () => go('Habit', { id: h.id }) }))} />
        </>
      ) : null}

      <Btn kind="s" label="Reorder" onPress={() => setReorder(true)} />
      <Note>Missed one? It still counts if you tick it.</Note>
      {archived.length ? <ArchivedList archived={archived} restore={restore} /> : null}
    </Screen>
  );
}

function ArchivedList({ archived, restore }: { archived: ReturnType<typeof useHabits.getState>['archived']; restore: (id: string) => void }) {
  return (
    <>
      <Section title="Archived" />
      <Group rows={archived.map((h) => ({ key: h.id, title: h.name, sub: 'Streak kept. Not scheduled.', trail: 'Restore', onPress: () => restore(h.id) }))} />
    </>
  );
}
