import { useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { tickHabit } from '@/features/habits/actions';
import { DragRows } from '@/features/habits/DragRows';
import { phases, easePhases, withOptional } from '@/features/habits/span';
import { useHabits } from '@/features/habits/store';
import { dayState, habitStreak, isDone, mainStreak, isPaused, isOptional, isSkipped, scheduledOn } from '@/features/habits/streak';
import { DaySky } from '@/features/habits/DaySky';
import { Road } from '@/features/habits/Road';
import { whereLine } from '@/features/habits/road';
import { RoadStyle } from '@/features/spark/RoadStyle';
import { useRoadLook } from '@/features/spark/worn';
import { useStat } from '@/lib/stats';
import { StopSheet } from '@/features/habits/StopSheet';
import { stopExtra, useStops } from '@/features/habits/stops';
import { dayLine } from '@/features/habits/timeline';
import { daysText } from '@/features/today/dates';
import { shouldBurst } from '@/features/today/confetti';
import { SleepAsk } from '@/features/glow/SleepAsk';
import { guessSleep, isBedHabit, shouldAskSleep } from '@/features/glow/sleepAsk';
import { FlameLit } from '@/features/today/FlameLit';
import { isMilestone } from '@/features/today/litLines';
import { StreakPop, type Streaked } from '@/features/today/StreakPop';
import { useToday } from '@/features/today/store';
import { formatTime, plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { dayKey, minOf, useDayKey, useNow } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, EmptyState, Group, Header, Hero, IconBtn, Note, Screen, Section, T, Track, toast } from '@/ui';

/** Artboard: design/screens/Routine.dc.html */

export default function Routine() {
  const { pro } = useTheme();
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
  const [style, setStyle] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const stopSteps = useStops((s) => s.steps);
  const stopNotes = useStops((s) => s.notes);
  const stopChecks = useStops((s) => s.checks);
  const { traveler, mark } = useRoadLook();
  const boughtFreezes = useHabits((s) => s.boughtFreezes);
  const hist = useMemo(() => ({ habits, ticks, skips, snapshots, target, boughtFreezes }), [habits, ticks, skips, snapshots, target, boughtFreezes]);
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
  const free = useMemo(() => new Set(today.filter((h) => isOptional(h, day, modes)).map((h) => h.id)), [today, day, modes]);
  const phase = useMemo(() => easePhases(phases(today, doneIds, nowMin), free), [today, doneIds, nowMin, free]);
  const lit = dayState(hist, day, modes) === 'lit';

  const reason = (h: (typeof habits)[number]) => {
    if (isSkipped(hist, h.id, day)) return 'Skipped today';
    if (isPaused(h, day, modes)) return `Paused today by ${modes[day]} mode`;
    if (day < h.activeFrom) return 'Starts later';
    return `Not today. ${daysText(h.days)}`;
  };

  const [litOpen, setLitOpen] = useState(false);
  const [streaked, setStreaked] = useState<Streaked | null>(null);
  const [mile, setMile] = useState<{ name: string; run: number } | null>(null);
  const [sleepDue, setSleepDue] = useState(false);
  const sleepMin = useStat('glow.sleepLastNight');
  const sleepAvg = useStat('glow.sleepAvg', 7);
  const tick = (id: string) => {
    const was = dayState(useHabits.getState(), day, modes) === 'lit';
    const r = tickHabit(id, day);
    const ticked = habits.find((x) => x.id === id);
    if (r && ticked && shouldAskSleep({ name: ticked.name, on: r.on, isToday: day === dayKey(), loggedMin: sleepMin ?? null })) setSleepDue(true);
    if (r?.on && !was && dayState(useHabits.getState(), day, modes) === 'lit') {
      haptic.success();
      // The lit moment shows once a day, here or on Today, whichever sees the flame light first.
      if (day === dayKey() && shouldBurst({ burstDay: useToday.getState().burstDay, today: day, wasLit: was, nowLit: true })) {
        useToday.getState().markBurst(day);
        setLitOpen(true);
        return;
      }
    }
    if (r?.on && day === dayKey()) {
      const h = habits.find((x) => x.id === id);
      if (!h) return;
      const days = habitStreak(useHabits.getState(), h, modes, day);
      if (isMilestone(days)) setMile({ name: h.name, run: days });
      else setStreaked((p) => ({ key: (p?.key ?? 0) + 1, name: h.name, days }));
    }
  };

  const extraOf = (id: string) => stopExtra({ steps: stopSteps, notes: stopNotes, checks: stopChecks }, id, day, doneIds.has(id));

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
      {pro ? null : <DaySky done={doneIds.size} total={today.length} line={dayLine(today, phase, nowMin, lit)} nowMin={nowMin} phases={today.map((h) => phase.get(h.id) ?? 'later')} />}

      {today.length ? (
        <Road stops={today.map((h) => ({ h, phase: phase.get(h.id) ?? 'later', days: habitStreak(hist, h, modes, day), extra: withOptional(free.has(h.id) && !doneIds.has(h.id), extraOf(h.id)) }))} nowMin={nowMin} traveler={traveler} mark={mark}
          onTick={tick} onOpen={setOpenId} onTraveler={() => toast(whereLine(today, nowMin))} />
      ) : null}

      {off.length ? (
        <>
          <Section title="Not today" />
          <Group rows={off.map((h) => ({ key: h.id, title: h.name, sub: reason(h), trail: formatTime(h.time), onPress: () => go('Habit', { id: h.id }) }))} />
        </>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <View style={{ flexGrow: 1 }}><Btn kind="s" label="Add a stop" onPress={() => go('HabitAdd')} /></View>
        <View style={{ flexGrow: 1 }}><Btn kind="s" label="Road style" onPress={() => setStyle(true)} /></View>
        <View style={{ flexGrow: 1 }}><Btn kind="s" label="Reorder" onPress={() => setReorder(true)} /></View>
        <View style={{ flexGrow: 1 }}><Btn kind="s" label="Past days" onPress={() => go('GrindPast')} /></View>
      </View>
      <Note>Tap a stop on the road to tick it. Tap its name for steps and a note. Missed one? It still counts if you tick it.</Note>
      <StopSheet habit={today.find((h) => h.id === openId) ?? null} day={day} done={openId ? doneIds.has(openId) : false} onClose={() => setOpenId(null)} onTick={tick} onDetails={(id) => go('Habit', { id })} />
      <RoadStyle open={style} onClose={() => setStyle(false)} />
      {archived.length ? <ArchivedList archived={archived} restore={restore} /> : null}
      <StreakPop pop={streaked} />
      <SleepAsk open={sleepDue && !litOpen && mile === null} day={day} guess={guessSleep({ nowMin, bedMin: habits.find((x) => isBedHabit(x.name))?.time ?? null, lastMin: sleepAvg ?? null })} onClose={() => setSleepDue(false)} />
      <FlameLit open={litOpen} day={day} run={mainStreak(hist, modes, day).n} onClose={() => setLitOpen(false)} />
      <FlameLit open={mile !== null} day={day} run={mile?.run ?? 0} name={mile?.name} onClose={() => setMile(null)} />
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
