import { useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { tickHabit } from '@/features/habits/actions';
import { DragRows } from '@/features/habits/DragRows';
import { phases } from '@/features/habits/span';
import { useHabits } from '@/features/habits/store';
import { dayState, habitStreak, isDone, mainStreak, isPaused, isSkipped, scheduledOn } from '@/features/habits/streak';
import { DaySky } from '@/features/habits/DaySky';
import { MARKS, TRAVELERS, useGrindLook, type DoneMark, type Traveler } from '@/features/habits/look';
import { Road } from '@/features/habits/Road';
import { whereLine } from '@/features/habits/road';
import { itemOf, isOpen, NO_LOOKS } from '@/features/spark/items';
import { LockedPills } from '@/features/spark/LockedPills';
import { useStat } from '@/lib/stats';
import { StopSheet } from '@/features/habits/StopSheet';
import { stepCount, useStops } from '@/features/habits/stops';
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
import { Btn, Card, EmptyState, Group, Header, Hero, IconBtn, Note, Screen, Section, Sheet, T, Track, toast } from '@/ui';

/** Artboard: design/screens/Routine.dc.html */

const TRAVELER_LABEL: Record<Traveler, string> = { runner: 'Runner', car: 'Car', bike: 'Bike', auto: 'Auto', rocket: 'Rocket' };
const MARK_LABEL: Record<DoneMark, string> = { flame: 'Flame', check: 'Check', star: 'Star', heart: 'Heart' };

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
  const owned = useStat('spark.owned') ?? NO_LOOKS;
  const pickedTraveler = useGrindLook((s) => s.traveler);
  const pickedMark = useGrindLook((s) => s.mark);
  // A ride or a mark that is not bought (or not synced yet) falls back to the free one.
  const traveler: Traveler = isOpen(owned, pickedTraveler) ? pickedTraveler : 'runner';
  const mark: DoneMark = isOpen(owned, pickedMark) ? pickedMark : 'flame';
  const setTraveler = useGrindLook((s) => s.setTraveler);
  const setMark = useGrindLook((s) => s.setMark);
  const boughtFreezes = useHabits((s) => s.boughtFreezes);
  const hist = useMemo(() => ({ habits, ticks, skips, snapshots, target, boughtFreezes }), [habits, ticks, skips, snapshots, target, boughtFreezes]);
  const locked = (id: string) => {
    const item = itemOf(id);
    toast(item ? `${item.name} costs ${item.cost} Spark.` : 'Not unlocked yet.', { action: { label: 'Shop', onPress: () => go('Spark') } });
  };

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

  const extraOf = (id: string): string | undefined => {
    const n = stepCount({ steps: stopSteps, notes: stopNotes, checks: stopChecks }, id, day);
    const parts = [n.total ? `${n.done} of ${n.total} steps` : null, stopNotes[id]?.trim() ? 'Note' : null].filter(Boolean);
    return parts.length ? parts.join('. ') : undefined;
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
      {pro ? null : <DaySky done={doneIds.size} total={today.length} line={dayLine(today, phase, nowMin, lit)} nowMin={nowMin} phases={today.map((h) => phase.get(h.id) ?? 'later')} />}

      {today.length ? (
        <Road stops={today.map((h) => ({ h, phase: phase.get(h.id) ?? 'later', days: habitStreak(hist, h, modes, day), extra: extraOf(h.id) }))} nowMin={nowMin} traveler={traveler} mark={mark}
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
      <Note>Tap a stop on the road to tick it. Tap its card for steps and a note. Missed one? It still counts if you tick it.</Note>
      <StopSheet habit={today.find((h) => h.id === openId) ?? null} day={day} done={openId ? doneIds.has(openId) : false} onClose={() => setOpenId(null)} onTick={tick} onDetails={(id) => go('Habit', { id })} />
      <Sheet open={style} onClose={() => setStyle(false)} title="Road style">
        <View style={{ gap: 12 }}>
          <T w={600}>Who travels</T>
          <LockedPills options={TRAVELERS.map((t) => ({ id: t, label: TRAVELER_LABEL[t], locked: !isOpen(owned, t) }))} value={traveler} onChange={(v) => setTraveler(v as Traveler)} onLocked={locked} />
          <T w={600}>A finished stop shows</T>
          <LockedPills options={MARKS.map((m) => ({ id: m, label: MARK_LABEL[m], locked: !isOpen(owned, m) }))} value={mark} onChange={(v) => setMark(v as DoneMark)} onLocked={locked} />
          <Btn label="Done" onPress={() => setStyle(false)} />
        </View>
      </Sheet>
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
