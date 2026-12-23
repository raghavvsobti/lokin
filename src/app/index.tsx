import '@/features';
import { useCallback, useEffect, useMemo, useRef, useState, type ElementRef } from 'react';
import { Image } from 'expo-image';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';

import { skipHabit, tickHabit, unskipHabit } from '@/features/habits/actions';
import { Road } from '@/features/habits/Road';
import { whereLine } from '@/features/habits/road';
import { phases, easePhases, withOptional } from '@/features/habits/span';
import { StopSheet } from '@/features/habits/StopSheet';
import { stopExtra, useStops } from '@/features/habits/stops';
import { useHabits, type Habit } from '@/features/habits/store';
import { dayState, habitStreak, isDone, isOptional, isSkipped, mainStreak, scheduledOn } from '@/features/habits/streak';
import { FirstContent } from '@/app/First';
import { candidates, pickOne, type OneThing } from '@/features/today/oneThing';
import { OneThingSheet } from '@/features/today/OneThingSheet';
import { Confetti } from '@/features/today/Confetti';
import { shouldBurst } from '@/features/today/confetti';
import { HabitSheet } from '@/features/today/HabitSheet';
import { Lead } from '@/features/today/parts';
import { Press } from '@/features/today/Press';
import { Rise } from '@/features/today/Rise';
import { skyPosition } from '@/features/today/sky';
import { MODE_CHIP, useMode, useToday } from '@/features/today/store';
import { useCountUp } from '@/features/today/useCountUp';
import { nextUp, upNextLine } from '@/features/today/upNext';
import { dueDate, isDoneNow, useTasks } from '@/features/tasks/store';
import { useMedicine } from '@/features/medicine/store';
import { isOn } from '@/features/discover/catalog';
import { Shortcuts } from '@/features/discover/Shortcuts';
import { TipCard } from '@/features/discover/TipCard';
import { PendingCard } from '@/features/links/PendingCard';
import { onThisDay, onThisDayLabel, yearsAgo } from '@/features/memories/logic';
import { liveStories, useStories } from '@/features/stories/store';
import { liveMemories, useMemories } from '@/features/memories/store';
import { firstName, openWhatsApp } from '@/features/squad/logic';
import { useSquad } from '@/features/squad/store';
import { PingHealth } from '@/features/shell/PingHealth';
import { useDiscover } from '@/features/discover/store';
import { AftercareCard } from '@/features/aftercare/Card';
import { BOWL, useCheckinNow } from '@/features/checkin/useOpen';
import { live } from '@/lib/record';
import { dayStory, greet, partOfDay, type Part } from '@/features/today/voice';
import { haptic } from '@/lib/haptics';
import { useStoreHealth } from '@/lib/registry';
import { count, formatDay, formatTime, litres, plural, relDay } from '@/lib/format';
import { go } from '@/lib/routes';
import { useSettings } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { addDays, dayKey, minOf, parseDay, useDayKey, useNow } from '@/lib/time';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { RoadStyle } from '@/features/spark/RoadStyle';
import { useRoadLook } from '@/features/spark/worn';
import { SparkBadge } from '@/features/spark/SparkBadge';
import { tierLabel } from '@/features/spark/levels';
import { DayCard, RecoveryTile, SparkTile, SquadTile, WaterTile, WordTile, goldenLine, type SquadLine } from '@/features/today/BentoTiles';
import { addWater } from '@/features/water/actions';
import { useGlow } from '@/features/glow/store';
import { recoveryOf } from '@/features/glow/recovery';
import { isWakeHabit } from '@/features/glow/sleepAsk';
import { useAi } from '@/features/ai/store';
import { DayScene } from '@/features/today/DayScene';
import { SkyTop, useSkyLook, type SkyNext } from '@/features/today/SkyTop';
import { SleepAsk } from '@/features/glow/SleepAsk';
import { guessSleep, isBedHabit, shouldAskSleep } from '@/features/glow/sleepAsk';
import { FlameLit } from '@/features/today/FlameLit';
import { isMilestone } from '@/features/today/litLines';
import { StreakPop, type Streaked } from '@/features/today/StreakPop';
import { Mascot, useMood } from '@/features/flame';
import { useShowing } from '@/features/security/focused';
import { Btn, Card, DayRing, EmptyState, Flame, Group, Hero, Icon, IconBtn, Screen, Section, T, TabHeader, toast, useMediaUri, useShake, type RowSpec } from '@/ui';

/** Artboard: design/screens/Main.dc.html */

/** The day ring. Smaller than it was, so the habit list starts higher and the story beside it has room for a long word. */
const RING = 96;

const HERO_BG: Record<Part, string> = { morning: HERO.butter, afternoon: HERO.sky, evening: HERO.rose, night: HERO.sand };

function StreakChip({ n, lit }: { n: number; lit: boolean }) {
  const { c, pro } = useTheme();
  const shown = useCountUp(n);
  const mood = useMood();
  return (
    <Pressable onPress={() => go('Streak')} accessibilityRole="link" accessibilityLabel={`Streak, ${plural(n, 'day')}, ${lit ? 'lit' : 'not lit'}`}
      style={({ pressed }) => ({ height: 44, paddingLeft: 8, paddingRight: 12, borderRadius: 22, backgroundColor: c.fill, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
      {pro ? <Flame size={24} lit={lit} /> : <Mascot mood={mood} size={32} />}
      <T w={700} title>{String(shown)}</T>
    </Pressable>
  );
}

function HabitRow({ h, on, skipped, days, first, last, next, onPress, onLongPress }: { h: Habit; on: boolean; skipped: boolean; days: number; first: boolean; last: boolean; next: boolean; onPress: () => void; onLongPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} onLongPress={onLongPress} accessibilityHint="Hold for more" accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={skipped ? `${h.name}, ${formatTime(h.time)}, skipped today` : `${h.name}, ${formatTime(h.time)}, ${plural(days, 'day')} streak`}
      style={{ opacity: skipped ? 0.55 : 1, minHeight: next ? 64 : 54, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, backgroundColor: next ? c.fill : 'transparent', marginVertical: next ? 2 : 0 }}>
      <T size={16} lh={20} color={next ? 'ink' : 'sub'} w={next ? 600 : 400} style={{ width: 72, textAlign: 'right' }}>{formatTime(h.time)}</T>
      <View style={{ width: 28, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
        {next ? null : <View style={{ position: 'absolute', left: 13, top: first ? 27 : 0, bottom: last ? 27 : 0, width: 2, backgroundColor: on ? c.tint : c.line }} />}
        <View style={{ width: next ? 30 : 26, height: next ? 30 : 26, borderRadius: 15, borderWidth: 2, borderColor: on || next ? c.tint : c.sub, backgroundColor: on ? c.tint : c.card, alignItems: 'center', justifyContent: 'center' }}>
          {on ? <Icon name="check" size={18} color="#17140f" sw={2.4} /> : null}
        </View>
      </View>
      <T size={next ? 19 : 17} lh={next ? 24 : 22} w={next ? 700 : 600} style={{ flex: 1, paddingVertical: 6 }}>{h.name}</T>
      {skipped ? (
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, backgroundColor: c.fill }}><T size={14} lh={18} w={600} color="sub">Skipped</T></View>
      ) : (
        <View accessibilityLabel={`${days} day streak`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: next ? 8 : 0 }}>
          <Flame size={24} lit={on} />
          <T w={600} color={on ? 'ink' : 'sub'} style={{ minWidth: 22 }}>{String(days)}</T>
        </View>
      )}
    </Press>
  );
}

/** A memory from this day in an earlier year. Not drawn when there is none or Memories is switched off. */
function OnThisDay() {
  const today = useDayKey();
  const all = useMemories((st) => st.memories);
  const squad = useSquad((st) => st.people);
  const off = useDiscover((st) => st.off);
  const hit = useMemo(() => onThisDay(liveMemories({ memories: all }), today)[0], [all, today]);
  const photoUri = useMediaUri(hit?.memory.media.find((x) => x.kind === 'photo'));
  if (!hit || !isOn(off, 'Memories')) return null;
  const { memory: m, years } = hit;
  const phoned = squad.filter((p) => p.deletedAt === null && m.people.includes(p.id) && !!p.phone?.trim());
  const to = phoned.length === 1 ? phoned[0] : undefined;
  return (
    <Card style={{ gap: 10 }}>
      <T size={14} lh={19} w={600} color="sub">{onThisDayLabel(years)}</T>
      <T lh={23}>{m.text}</T>
      {photoUri ? <Image source={{ uri: photoUri }} style={{ width: '100%', height: 160, borderRadius: 16 }} contentFit="cover" accessibilityLabel="Photo from that day" /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn label="Open" kind="s" onPress={() => go('MemoryEdit', { id: m.id })} style={{ flexGrow: 1, flexBasis: 120 }} />
        {to ? <Btn label={`Send to ${firstName(to.name)}`} onPress={() => void openWhatsApp(m.text, to.phone)} style={{ flexGrow: 1, flexBasis: 120 }} /> : null}
      </View>
    </Card>
  );
}

/** A story that happened on this day in an earlier year. A small card under the memory one, and it leaves when Stories is switched off. */
function StoryOnThisDay() {
  const today = useDayKey();
  const all = useStories((st) => st.stories);
  const off = useDiscover((st) => st.off);
  const hit = useMemo(
    () => liveStories({ stories: all }).flatMap((story) => { const years = story.when ? yearsAgo(story.when.from, today) : null; return years === null ? [] : [{ story, years }]; })
      .sort((a, b) => b.years - a.years || a.story.createdAt - b.story.createdAt)[0],
    [all, today],
  );
  if (!hit || !isOn(off, 'Stories')) return null;
  return (
    <Card style={{ gap: 10 }}>
      <T size={14} lh={19} w={600} color="sub">{`A story from this day, ${plural(hit.years, 'year')} ago`}</T>
      <T lh={23}>{hit.story.title}</T>
      <Btn label="Open" kind="s" onPress={() => go('Story', { id: hit.story.id })} />
    </Card>
  );
}

/** After the suggestion sheet closes, shakes are ignored for this long. */
const SHAKE_COOLDOWN_MS = 3000;

export default function Main() {
  // Above every early return: hooks run in the same order on every render.
  const checkin = useCheckinNow();
  const { c } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  // The header row holds the streak chip, +, search, bell and avatar. On a narrow or large-font phone the + moves into the list.
  const narrow = width / Math.max(1, fontScale) < 372;
  const now = useDayKey();
  const clock = useNow();
  const name = useSettings((st) => st.name);
  // First visit after setup, or the first launch since the tour shipped: open it once. Not over sample data.
  const tourDue = useSettings((st) => st.onboarded && !st.tourSeen && !st.demo);
  useEffect(() => {
    if (!tourDue) return undefined;
    const t = setTimeout(() => { if (!useSettings.getState().tourSeen) go('Tour'); }, 600);
    return () => clearTimeout(t);
  }, [tourDue]);
  const data = useHabits();
  const modeDays = useToday((st) => st.modeDays);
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
  const reminders = useTasks((st) => st.reminders);
  const meds = useMedicine((st) => st.meds);
  const doseLog = useMedicine((st) => st.doses);
  const todayEvents = useStat('calendar.eventsOn', now);
  const webLayout = useSettings((st) => st.webLayout);
  const bp = Platform.OS !== 'web' || width < 600 || webLayout === 'classic' ? 'phone' : width >= 1200 ? 'wide' : width >= 960 ? 'desktop' : 'tablet';
  const wide = bp !== 'phone';
  const chat = useAi((st) => st.bubble);
  const skyTop = useSettings((st) => st.homeTop !== 'card');
  const spark = useStat('spark.summary');
  const golden = useStat('spark.goldenHour');
  const wordToday = useStat('words.firstToday');
  const birthdays = useStat('squad.birthdaysOn', now);
  const glowBody = useGlow((st) => st.body);
  const [menu, setMenu] = useState<Habit | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { traveler, mark: doneMark } = useRoadLook();
  const [roadStyle, setRoadStyle] = useState(false);
  const stopSteps = useStops((st) => st.steps);
  const stopNotes = useStops((st) => st.notes);
  const stopChecks = useStops((st) => st.checks);
  const off = useDiscover((st) => st.off);
  const on = (id: string) => isOn(off, id);

  const list = data.habits.filter((h) => scheduledOn(h, now, modeDays)).sort((a, b) => a.time - b.time || a.order - b.order);
  // A skipped habit stays in the list, greyed, but leaves the count, the next up and the picks.
  const skippedIds = new Set(list.filter((h) => isSkipped(data, h.id, now)).map((h) => h.id));
  const active = list.filter((h) => !skippedIds.has(h.id));
  const done = active.filter((h) => isDone(data, h.id, now)).length;
  const lit = dayState(data, now, modeDays) === 'lit';
  const streak = mainStreak(data, modeDays, now).n;
  const nowMin = minOf(clock);
  const part = partOfDay(nowMin);
  const skyLook = useSkyLook(part);
  const hello = greet(nowMin, name, parseDay(now).d);
  const story = dayStory({ done, total: active.length, lit, target: data.target, part });
  const sky = skyPosition(nowMin);
  const shownDone = useCountUp(done);
  const up = nextUp({
    nowMin,
    habits: active.map((h) => ({ id: h.id, name: h.name, time: h.time, done: isDone(data, h.id, now) })),
    reminders: live(reminders).filter((r) => dueDate(r, now) === now).map((r) => ({ id: r.id, title: r.title, time: r.time, done: isDoneNow(r, now) })),
    meds: live(meds).filter((m) => m.remindTimes.length > 0).map((m) => ({ name: m.name, times: m.remindTimes, taken: live(doseLog).filter((d) => d.medId === m.id && dayKey(d.at) === now).length })),
    events: (todayEvents ?? []).map((e) => ({ title: e.title, time: e.time })),
  });
  const nextId = active.find((h) => !isDone(data, h.id, now))?.id ?? null;
  const skipped = list.filter((h) => skippedIds.has(h.id));
  const doneSet = new Set(active.filter((h) => isDone(data, h.id, now)).map((h) => h.id));
  const free = new Set(active.filter((h) => isOptional(h, now, modeDays)).map((h) => h.id));
  const phase = easePhases(phases(active, doneSet, nowMin), free);
  const extraOf = (id: string) => stopExtra({ steps: stopSteps, notes: stopNotes, checks: stopChecks }, id, now, doneSet.has(id));

  // The flame confetti: once a day, from the ring.
  const ringRef = useRef<ElementRef<typeof Pressable>>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [litOpen, setLitOpen] = useState(false);
  // Every tick shows the habit's own run. A milestone run takes the full screen.
  const [streaked, setStreaked] = useState<Streaked | null>(null);
  const [mile, setMile] = useState<{ name: string; run: number } | null>(null);
  // Ticking the wake-up habit asks about last night, once the full screen (if any) has closed.
  const [sleepDue, setSleepDue] = useState(false);
  const sleepMin = useStat('glow.sleepLastNight');
  const sleepAvg = useStat('glow.sleepAvg', 7);
  const [origin, setOrigin] = useState({ x: width * 0.28, y: 300 });

  // One thing: shake the phone, or tap the row, and Betterish picks one small thing to do now.
  const [one, setOne] = useState<{ open: boolean; n: number }>({ open: false, n: 0 });
  const things = candidates({
    nowMin,
    habits: active.filter((h) => !isDone(data, h.id, now)).map((h) => ({ id: h.id, name: h.name, time: h.time })),
    waterMl, goalMl,
    dosesLeft: doses ? doses.reduce((k, d) => k + Math.max(0, d.planned - d.taken), 0) : 0,
    overdueCalls: (overdue ?? []).map((o) => o.name),
    openTasks: open,
  });
  // A shake opens the sheet once. While it is open shakes do nothing, and for 3 seconds after it closes.
  const [cooling, setCooling] = useState(false);
  const cool = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(cool.current), []);
  const openOne = useCallback(() => { haptic.select(); setOne((o) => (o.open ? o : { open: true, n: 0 })); }, []);
  const closeOne = useCallback(() => {
    setOne({ open: false, n: 0 });
    setCooling(true);
    clearTimeout(cool.current);
    cool.current = setTimeout(() => setCooling(false), SHAKE_COOLDOWN_MS);
  }, []);
  // Only while Today is the screen showing: a shake on another screen must not open Today's suggestion.
  const showing = useShowing();
  useShake(openOne, data.habits.length > 0 && !unreadable && !one.open && !cooling && showing);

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
    let full = false;
    const r = tickHabit(h.id, now);
    const nowLit = dayState(useHabits.getState(), now, modeDays) === 'lit';
    if (r && r.on && !wasLit && nowLit) {
      haptic.success();
      if (shouldBurst({ burstDay: useToday.getState().burstDay, today: now, wasLit, nowLit })) {
        useToday.getState().markBurst(now);
        ringRef.current?.measureInWindow?.((x, y, w, hh) => setOrigin({ x: x + w / 2, y: y + hh / 2 }));
        setBurstKey((k) => k + 1);
        setLitOpen(true);
        full = true;
      }
    }
    if (r && shouldAskSleep({ name: h.name, on: r.on, isToday: true, loggedMin: sleepMin ?? null })) setSleepDue(true);
    if (r && r.on) {
      const days = habitStreak(useHabits.getState(), h, modeDays, now);
      // The day's flame already has the screen for this tick.
      if (full) { /* nothing more */ } else if (isMilestone(days)) setMile({ name: h.name, run: days });
      else setStreaked((p) => ({ key: (p?.key ?? 0) + 1, name: h.name, days }));
    }
    if (r && !r.on && wasLit && !nowLit) {
      toast('Flame unlit.', { action: { label: 'Undo', onPress: () => { tickHabit(h.id, now); } } });
    }
  };

  const rows: RowSpec[] = [];
  if (narrow) rows.push({ lead: <Lead name="plus" />, title: 'Quick add', sub: 'Type it. We file it.', to: 'QuickAdd' });
  // Next event today or tomorrow only (spec 9).
  if (event && event.day <= addDays(now, 1) && on('Calendar')) {
    const when = event.time === null ? (event.day === now ? 'All day' : `${relDay(event.day, now)}, all day`) : event.day === now ? formatTime(event.time) : `${relDay(event.day, now)}, ${formatTime(event.time)}`;
    rows.push({ lead: <Lead name="cal" />, title: event.title, sub: when, to: 'Calendar' });
  } else if (on('Calendar')) {
    // Always a way in, even with nothing coming up.
    rows.push({ lead: <Lead name="cal" />, title: 'Calendar', sub: 'Events, flights and fasts', to: 'Calendar' });
  }
  if (on('Todo')) rows.push({ lead: <Lead name="tick" />, title: 'Tasks', sub: 'Things to finish', trail: open > 0 ? `${open} open` : undefined, to: 'Todo' });
  if (on('Tasks')) rows.push({ lead: <Lead name="bell" />, title: 'Reminders', sub: 'Things to remember', trail: dueToday > 0 ? `${dueToday} today` : undefined, to: 'Tasks' });
  if (on('Water') && waterMl !== null && goalMl) rows.push({ lead: <Lead name="cup" />, title: 'Water', trail: `${litres(waterMl).replace(' L', '')} of ${litres(goalMl)}`, to: 'Water' });
  if (on('CheckIn')) rows.push({ lead: <Lead d={BOWL} />, title: 'Check-in', sub: checkin.line, trail: checkin.left.length ? `${checkin.left.length} left` : undefined, to: 'CheckIn' });
  const doOne = (p: OneThing) => {
    closeOne();
    if (p.kind === 'habit' && p.id) {
      const h = list.find((x) => x.id === p.id);
      if (h) press(h);
    } else if (p.to) go(p.to);
  };
  const dosesLeft = doses ? doses.reduce((k, d) => k + Math.max(0, d.planned - d.taken), 0) : 0;
  if (dosesLeft > 0 && on('Medicine')) rows.push({ lead: <Lead name="pill" />, title: 'Medicine', sub: `${plural(dosesLeft, 'dose')} left today`, to: 'Medicine' });
  if (overdue && overdue.length > 0) rows.push({ lead: <Lead name="call" />, title: 'Calls', sub: `${overdue.length} overdue`, to: 'Squad' });
  if (on('Journal')) rows.push({ lead: <Lead name="pen" />, title: 'Journal', sub: pages && pages.length ? 'Written today' : 'Write today’s page', to: 'Journal' });
  // A total note count says nothing about today (absurd item 21): the row has no trail.
  if (on('Notes')) rows.push({ lead: <Lead name="doc" />, title: 'Notes', sub: 'Lists, sketches, loose thoughts', to: 'Notes' });

  const only: RowSpec[] = [
    { lead: <Lead name="stuff" />, title: 'Year in pixels', sub: 'Your year, one square a day', to: 'Pixels' },
    { lead: <Lead name="lock" />, title: 'Time capsule', sub: 'Write to future you', to: 'Capsule' },
    { lead: <Lead name="people" />, title: 'Squad roulette', sub: 'Let fate pick who to call', to: 'Roulette' },
  ].filter((r) => on(r.to));

  const heroBg = HERO_BG[part];
  const empty = data.habits.length === 0;

  // The Sky top: the next thing, with the one button that finishes it or opens where it is finished.
  const next: SkyNext = (() => {
    if (!up) return { line: 'Nothing else has a time today', title: 'Pick one small thing?', action: 'Pick', label: 'Pick one small thing', onPress: openOne };
    const base = { line: `Next, ${formatTime(up.at)}`, title: up.title };
    const h = up.kind === 'habit' ? active.find((x) => x.id === up.id) : undefined;
    if (h) return { ...base, action: 'Done', label: `Done, ${h.name}`, onPress: () => press(h) };
    const rid = up.kind === 'reminder' ? up.id : undefined;
    if (rid) {
      const flip = () => useTasks.getState().toggleReminder(rid);
      return { ...base, action: 'Done', label: `Done, ${up.title}`, onPress: () => { if (flip()) { haptic.success(); toast(`Done. ${up.title}`, { action: { label: 'Undo', onPress: () => { flip(); } } }); } } };
    }
    const to = up.kind === 'medicine' ? 'Medicine' : 'Calendar';
    return { ...base, action: 'Open', label: `Open ${up.title}`, onPress: () => go(to) };
  })();
  const top = skyTop && !empty ? {
    tint: skyLook.sky,
    node: (
      <SkyTop wide={bp === 'wide' || bp === 'desktop'} part={part} day={now} head={hello.head} line={hello.line}
        stops={active.map((h) => ({ h, phase: phase.get(h.id) ?? 'later', days: habitStreak(data, h, modeDays, now) }))}
        done={done} shown={shownDone} story={story.line} mode={on('Modes') ? MODE_CHIP[mode] : null} streak={streak} lit={lit} next={next} add={!narrow} chat={chat} bubbleRef={ringRef}
        onTick={(id) => { const h = active.find((x) => x.id === id); if (h) press(h); }}
        onOpen={setOpenId}
        onHold={(id) => { const h = active.find((x) => x.id === id); if (h) { haptic.select(); setMenu(h); } }} />
    ),
  } : undefined;

  const sheets = (
    <>
      <HabitSheet name={menu?.name ?? ''} open={!!menu} onClose={() => setMenu(null)}
          skip={menu ? (isSkipped(data, menu.id, now) ? 'undo' : isDone(data, menu.id, now) ? null : 'skip') : null}
          onSkip={() => {
            const h = menu; setMenu(null);
            if (!h) return;
            if (isSkipped(useHabits.getState(), h.id, now)) { unskipHabit(h.id); return; }
            skipHabit(h.id);
            toast(`Skipped ${h.name} for today.`, { action: { label: 'Undo', onPress: () => unskipHabit(h.id) } });
          }}
          onStreak={() => { const id = menu?.id; setMenu(null); if (id) go('Habit', { id }); }}
          onEdit={() => { const id = menu?.id; setMenu(null); if (id) go('HabitAdd', { id }); }} />
        <OneThingSheet open={one.open} pick={pickOne(things, one.n)} more={things.length > 1} onClose={closeOne} onDo={doOne} onAnother={() => { haptic.select(); setOne((o) => ({ open: true, n: o.n + 1 })); }} />
    </>
  );
  const overlays = (
    <>
      <Confetti burstKey={burstKey} origin={origin} />
      <StreakPop pop={streaked} />
      <SleepAsk open={sleepDue && !litOpen && mile === null} day={now} guess={guessSleep({ nowMin, bedMin: list.find((x) => isBedHabit(x.name))?.time ?? null, lastMin: sleepAvg ?? null })} onClose={() => setSleepDue(false)} />
      <FlameLit open={litOpen} day={now} run={streak} onClose={() => setLitOpen(false)} />
      <FlameLit open={mile !== null} day={now} run={mile?.run ?? 0} name={mile?.name} onClose={() => setMile(null)} />
    </>
  );


  if (wide && !empty) {
    const nights = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6));
    const sleepOn = (d: string) => glowBody.find((b) => b.day === d && b.deletedAt === null)?.sleepMin ?? 0;
    const wakeMin = data.habits.find((x) => x.deletedAt === null && isWakeHabit(x.name))?.time ?? null;
    const feel = glowBody.find((b) => b.deletedAt === null && b.day === now)?.sleepFeel ?? null;
    const recovery = recoveryOf({ nights: nights.map(sleepOn), feel, wakeMin, clock: (m) => formatTime(m) });
    const hm = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
    const recLine = recovery ? `${hm(recovery.last)} last night.${recovery.bedBy != null ? ` In bed by ${formatTime(recovery.bedBy)}.` : ''}` : '';
    const squadLines: SquadLine[] = [];
    for (const n of (birthdays ?? []).slice(0, 2)) squadLines.push({ key: `b-${n}`, initial: n.slice(0, 1).toUpperCase(), bg: HERO.rose, title: `${n}'s birthday`, sub: 'Today. Say it before midnight.', to: 'People' });
    for (const late of (overdue ?? []).slice(0, 3 - squadLines.length)) squadLines.push({ key: `o-${late.personId}`, initial: late.name.slice(0, 1).toUpperCase(), bg: HERO.pop, title: firstName(late.name), sub: `${plural(late.daysLate, 'day')} overdue for a call`, to: 'Person', params: { id: late.personId } });
    const showSpark = !!spark && !spark.quiet;
    const goldenOn = golden && nowMin < golden.endMin ? goldenLine(golden.startMin) : null;
    const modeChip = on('Modes') ? MODE_CHIP[mode] : null;
    const sky_ = sky;
    const sparkTile = showSpark ? <SparkTile level={spark.level.level} tier={tierLabel(spark.level.level)} balance={spark.balance} pct={spark.level.pct} left={Math.max(0, spark.level.need - spark.level.into)} golden={goldenOn} /> : null;
    const cell = { flexGrow: 1, flexShrink: 1, flexBasis: bp === 'wide' ? 240 : 260, minWidth: 240 } as const;
    const small = (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'stretch' }}>
        {on('Water') && waterMl !== null && goalMl ? <View style={cell}><WaterTile ml={waterMl} goal={goalMl} onAdd={(ml) => { addWater(ml); }} /></View> : null}
        {recovery ? <View style={cell}><RecoveryTile score={recovery.score} level={recovery.level} line={recLine} /></View> : null}
        <View style={cell}><SquadTile lines={squadLines} /></View>
        {wordToday ? <View style={cell}><WordTile word={wordToday} /></View> : null}
      </View>
    );
    return (
      <>
        <Screen tab="today" gap={18} top={top} fab={!top} header={
          <TabHeader
            title={hello.head}
            mid={<><StreakChip n={streak} lit={lit} />{bp === 'tablet' ? <IconBtn icon="plus" label="Quick add" to="QuickAdd" /> : null}</>}
            sub={<T size={17} lh={23} color="sub" style={{ marginTop: 4 }}>{hello.line}</T>}
          />
        }>
          <View style={{ gap: 18 }}>
            {top ? null : <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'stretch' }}>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: bp === 'wide' && showSpark ? '64%' : '100%', minWidth: 0, minHeight: 270 }}>
                <Rise i={0} style={{ flex: 1 }}>
                  <DayCard bg={heroBg} sky={sky_} nowMin={nowMin} width={760} done={done} total={active.length} shown={shownDone} story={story.line} up={up ? upNextLine(up) : null} modeChip={modeChip} streak={streak} ringRef={ringRef} />
                </Rise>
              </View>
              {showSpark && bp === 'wide' ? (
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 260, minHeight: 250 }}>{sparkTile}</View>
              ) : null}
            </View>
            {showSpark && bp !== 'wide' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}><View style={{ flexGrow: 1, flexBasis: 300 }}>{sparkTile}</View></View> : null}
            {active.length ? (
              <Rise i={1} style={{ gap: 12 }}>
                <Section title={nextId ? 'Your day' : 'All ticked'} right="The grind" onRight={() => go('Routine')} />
                <Road stops={active.map((h) => ({ h, phase: phase.get(h.id) ?? 'later', days: habitStreak(data, h, modeDays, now), extra: withOptional(free.has(h.id) && !doneSet.has(h.id), extraOf(h.id)) }))}
                  nowMin={nowMin} traveler={traveler} mark={doneMark}
                  onTick={(id) => { const h = active.find((x) => x.id === id); if (h) press(h); }}
                  onOpen={setOpenId}
                  onHold={(id) => { const h = active.find((x) => x.id === id); if (h) { haptic.select(); setMenu(h); } }}
                  onTraveler={() => toast(whereLine(active, nowMin), { action: { label: 'Road style', onPress: () => setRoadStyle(true) } })} />
              </Rise>
            ) : null}</>}
            {small}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
            <View style={{ flexGrow: 1, flexBasis: 380, minWidth: 300, gap: 18 }}>
              <Shortcuts />
              <OnThisDay />
              <StoryOnThisDay />
              <TipCard />
              {rows.length ? <View style={{ gap: 12 }}><Section title="The rest" /><Group rows={rows} /></View> : null}
            </View>
            <View style={{ flexGrow: 1, flexBasis: 380, minWidth: 300, gap: 18 }}>
              <PingHealth only />
              <PendingCard />
              <AftercareCard />
              <Group rows={[{ lead: <Icon d='<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>' />, title: 'Pick one thing for me', sub: 'Or shake the phone. It decides.', onPress: openOne }]} />
              {skipped.length ? (
                <Card padH={0} padV={8} style={{ paddingLeft: 8, paddingRight: 16 }}>
                  {skipped.map((h, i) => (
                    <HabitRow key={h.id} h={h} on={false} skipped days={habitStreak(data, h, modeDays, now)} first={i === 0} last={i === skipped.length - 1} next={false} onPress={() => { haptic.select(); setMenu(h); }} onLongPress={() => { haptic.select(); setMenu(h); }} />
                  ))}
                </Card>
              ) : null}
              {only.length ? <View style={{ gap: 12 }}><Section title="Only in Betterish" /><Group rows={only} /></View> : null}
            </View>
          </View>
          <RoadStyle open={roadStyle} onClose={() => setRoadStyle(false)} />
          <StopSheet habit={active.find((h) => h.id === openId) ?? null} day={now} done={openId ? isDone(data, openId, now) : false}
            onClose={() => setOpenId(null)} onTick={(id) => { const h = active.find((x) => x.id === id); if (h) press(h); }} onDetails={(id) => go('Habit', { id })} />
          {sheets}
        </Screen>
        {overlays}
      </>
    );
  }


  return (
    <>
      <Screen tab="today" gap={18} top={top} fab={!top} header={
        <TabHeader
          title={hello.head}
          mid={<><StreakChip n={streak} lit={lit} />{narrow ? null : <IconBtn icon="plus" label="Quick add" to="QuickAdd" />}</>}
          sub={<T size={17} lh={23} color="sub" style={{ marginTop: 4 }}>{hello.line}</T>}
        />
      }>
        {empty ? (
          <FirstContent />
        ) : (
          <>
            {top ? null : <Rise i={0}>
              <Hero bg={heroBg} pad={0}>
                <DayScene body={sky.body} t={sky.t} nowMin={nowMin} width={width - 44} height={92} ground={heroBg} />
                <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 14 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, marginTop: -6 }}>
                    <T size={14} lh={20} w={600} color="sub">{`${formatDay(now, 'long')}.`}</T>
                    {on('Modes') ? (
                      <Pressable onPress={() => go('Modes')} accessibilityRole="link" accessibilityLabel={`Day mode, ${MODE_CHIP[mode]}`} hitSlop={8} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, backgroundColor: ON_HERO }}><T size={13} lh={18} w={700} color="#fbf8f1">{MODE_CHIP[mode]}</T></View>
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
                    <Pressable ref={ringRef} onPress={() => go('Routine')} accessibilityRole="link" accessibilityLabel={`${done} of ${active.length} done, open routine`} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
                      <View>
                        {/* The ring's own track is the theme fill, which vanishes on a hero colour. This one is always readable. */}
                        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: RING, height: RING, borderRadius: RING / 2, borderWidth: 9, borderColor: 'rgba(23,20,15,0.16)' }} />
                        <DayRing size={RING} stroke={9} done={done} total={active.length}>
                          <T size={38} lh={42} w={800} title em={-0.03}>{String(shownDone)}</T>
                          <T size={14} lh={16} color="sub">{`of ${active.length}`}</T>
                        </DayRing>
                      </View>
                    </Pressable>
                    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0, gap: 6 }}>
                      <T size={21} lh={26} w={700} title em={-0.01}>{story.line}</T>
                      {up ? <T size={15} lh={20} w={600} color="sub" accessibilityLabel={upNextLine(up)}>{upNextLine(up)}</T> : null}
                    </View>
                  </View>
                  <SparkBadge wide />
                </View>
              </Hero>
            </Rise>}
            <Shortcuts />
            <PingHealth only />
            <OnThisDay />
            <StoryOnThisDay />
            <PendingCard />
            <Rise i={1} style={{ gap: 12 }}>
              <Section title={nextId ? 'Your day' : active.length ? 'All ticked' : list.length ? 'All skipped' : 'Today'} right={active.length ? 'The grind' : undefined} onRight={() => go('Routine')} />
              {active.length ? (
                <Road stops={active.map((h) => ({ h, phase: phase.get(h.id) ?? 'later', days: habitStreak(data, h, modeDays, now), extra: withOptional(free.has(h.id) && !doneSet.has(h.id), extraOf(h.id)) }))}
                  nowMin={nowMin} traveler={traveler} mark={doneMark}
                  onTick={(id) => { const h = active.find((x) => x.id === id); if (h) press(h); }}
                  onOpen={setOpenId}
                  onHold={(id) => { const h = active.find((x) => x.id === id); if (h) { haptic.select(); setMenu(h); } }}
                  onTraveler={() => toast(whereLine(active, nowMin), { action: { label: 'Road style', onPress: () => setRoadStyle(true) } })} />
              ) : list.length ? null : (
                <Card><T color="sub">{mode === 'Normal' ? 'Rest day. Nothing planned.' : `${MODE_CHIP[mode]}. Habits are paused.`}</T></Card>
              )}
              {skipped.length ? (
                <Card padH={0} padV={8} style={{ paddingLeft: 8, paddingRight: 16 }}>
                  {skipped.map((h, i) => (
                    <HabitRow key={h.id} h={h} on={false} skipped days={habitStreak(data, h, modeDays, now)} first={i === 0} last={i === skipped.length - 1} next={false} onPress={() => { haptic.select(); setMenu(h); }} onLongPress={() => { haptic.select(); setMenu(h); }} />
                  ))}
                </Card>
              ) : null}
              <StopSheet habit={active.find((h) => h.id === openId) ?? null} day={now} done={openId ? isDone(data, openId, now) : false}
                onClose={() => setOpenId(null)} onTick={(id) => { const h = active.find((x) => x.id === id); if (h) press(h); }} onDetails={(id) => go('Habit', { id })} />
            </Rise>
            <Rise i={2}>
              <Group rows={[{ lead: <Icon d='<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>' />, title: 'Pick one thing for me', sub: 'Or shake the phone. It decides.', onPress: openOne }]} />
            </Rise>
          </>
        )}
        <AftercareCard />
        {empty ? null : <TipCard />}
        {rows.length ? (
          <Rise i={3} style={{ gap: 12 }}>
            <Section title="The rest" />
            <Group rows={rows} />
          </Rise>
        ) : null}
        {only.length ? (
          <Rise i={4} style={{ gap: 12 }}>
            <Section title="Only in Betterish" />
            <Group rows={only} />
          </Rise>
        ) : null}
        {sheets}
      </Screen>
      {overlays}
    </>
  );
}
