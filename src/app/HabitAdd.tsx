import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { pauseAlarmsOfHabit, saveAlarm } from '@/features/alarms/actions';
import { newAlarm, useAlarms } from '@/features/alarms/store';
import { needIn, NEEDS as DAY_NEEDS, withNeed } from '@/features/habits/dayPlan';
import { suggestPlan } from '@/features/habits/sense';
import { endOf, linkOf } from '@/features/habits/span';
import { useHabit, useHabits } from '@/features/habits/store';
import { ICONS, type HabitIcon, type HabitLink, type Mode } from '@/features/habits/types';
import { daysCount, EVERY_DAY, type Days } from '@/features/today/dates';
import { MODE_CHIP } from '@/features/today/modeText';
import { Lead, TimeCard } from '@/features/today/parts';
import { SaveBar } from '@/features/today/SaveBar';
import { formatTime, plural } from '@/lib/format';
import { useNotifyStatus } from '@/lib/notify';
import { back, go } from '@/lib/routes';
import type { Min } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Card, Checks, ConfirmSheet, Field, Group, Header, NameCard, NavBtn, Note, Pills, Screen, Sheet, T, TimeField, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/HabitAdd.dc.html. Add and edit. */

const KINDS: readonly Mode[] = ['Normal', 'Fasting', 'Holiday', 'Sick', 'Travel'];
const NO_OFF = DAY_NEEDS.filter((n) => n !== 'Off');
const planText = (p: { pauseIn: Mode[]; easyIn: Mode[] }): string => {
  const of = (n: 'Off' | 'Optional') => KINDS.filter((m) => needIn(p, m) === n).map((m) => m.toLowerCase()).join(', ');
  return [of('Off') && `Off: ${of('Off')}`, of('Optional') && `Optional: ${of('Optional')}`].filter(Boolean).join('. ') || 'A must every day';
};
const ALARM_CHOICES = ['No alarm', 'At start', '5 min before', '10 min before', '30 min before'] as const;
type AlarmChoice = (typeof ALARM_CHOICES)[number];
const OFFSET: Record<AlarmChoice, number | null> = { 'No alarm': null, 'At start': 0, '5 min before': 5, '10 min before': 10, '30 min before': 30 };

const LINKS = ['Nothing', 'Zen mode', 'Gym'] as const;
type LinkChoice = (typeof LINKS)[number];
const LINK_OF: Record<LinkChoice, HabitLink | null> = { Nothing: null, 'Zen mode': 'zen', Gym: 'gym' };
const CHOICE_OF = (l: HabitLink | null): LinkChoice => (l === 'zen' ? 'Zen mode' : l === 'gym' ? 'Gym' : 'Nothing');
/** A new habit is 30 minutes long until the person says otherwise. */
const NEW_SPAN = 30;

const shortOf = (name: string) => name.trim().split(' ')[0];

export default function HabitAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const h = useHabit(id);
  const habits = useHabits((s) => s.habits);
  const ticks = useHabits((s) => s.ticks);
  const add = useHabits((s) => s.add);
  const update = useHabits((s) => s.update);
  const archive = useHabits((s) => s.archive);
  const alarm = useAlarms((s) => s.alarms.find((a) => a.habitId === id && !!id && a.deletedAt === null));
  const notify = useNotifyStatus();

  const [name, setName] = useState(h?.name ?? '');
  const [short, setShort] = useState(h?.short ?? '');
  const [shortTouched, setShortTouched] = useState(!!h);
  const [time, setTime] = useState(h?.time ?? 420);
  const [end, setEnd] = useState<number>(h ? endOf(h) : 420 + NEW_SPAN);
  const [linkPick, setLinkPick] = useState<LinkChoice | null>(null);
  const [days, setDays] = useState<Days>(h?.days ?? [...EVERY_DAY]);
  // Until the person sets it, a new habit's day plan follows its name: Office is off on a holiday, Gym is optional.
  const [planPick, setPlan] = useState<{ pauseIn: Mode[]; easyIn: Mode[] } | null>(h ? { pauseIn: h.pauseIn, easyIn: h.easyIn ?? [] } : null);
  const [about, setAbout] = useState(h?.about ?? '');
  const [counts, setCounts] = useState(h?.counts ?? true);
  const [icon, setIcon] = useState<HabitIcon>(h?.icon ?? 'Dumbbell');
  const [choice, setChoice] = useState<AlarmChoice>('No alarm');
  const [picking, setPicking] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [asking, setAsking] = useState<'delete' | 'discard' | null>(null);
  // Set when Save was tapped with something missing, so the missing part turns red.
  const [tried, setTried] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const dayBox = useRef<NudgeRef>(null);

  if (id && !h) {
    return (
      <Screen header={<Header title="Edit habit" back={{ label: 'The grind', to: 'Routine' }} />}>
        <T color="sub" center>This isn't here anymore.</T>
        <Btn label="Back" onPress={() => back('Routine')} />
      </Screen>
    );
  }

  const trimmed = name.trim();
  const guess = suggestPlan(trimmed, about);
  const plan = planPick ?? { pauseIn: guess.off, easyIn: guess.easy };
  const endBad = end <= time;
  const ok = trimmed.length > 0 && days.some(Boolean) && !endBad;
  // Until the person picks, the link follows the name: an existing habit shows what it is, a new one what its name suggests.
  const choice0 = CHOICE_OF(h ? linkOf(h) : linkOf({ name: trimmed, link: undefined }));
  const linkChoice = linkPick ?? choice0;
  const duplicate = trimmed.length > 0 && habits.some((x) => x.id !== id && x.name.trim().toLowerCase() === trimmed.toLowerCase());
  const noneCount = !counts && habits.every((x) => x.id === id || !x.counts);
  const dirty = h
    ? name !== h.name || short !== h.short || time !== h.time || end !== endOf(h) || linkChoice !== CHOICE_OF(linkOf(h)) || days.join() !== h.days.join() || plan.pauseIn.join() !== h.pauseIn.join() || plan.easyIn.join() !== (h.easyIn ?? []).join() || about !== (h.about ?? '') || counts !== h.counts || icon !== h.icon
    : name !== '' || time !== 420 || end !== 420 + NEW_SPAN || linkPick !== null || planPick !== null || about !== '' || choice !== 'No alarm' || days.some((d) => !d);
  const history = h ? new Set(ticks.filter((t) => t.habitId === h.id && t.deletedAt === null).map((t) => t.day)).size : 0;

  const onName = (v: string) => {
    setName(v);
    if (!shortTouched) setShort(shortOf(v));
  };
  // Moving the start moves the end with it, so the habit keeps its length.
  const onStart = (v: number) => {
    setEnd((e) => Math.min(24 * 60 - 1, e + (v - time)));
    setTime(v);
  };
  const save = async () => {
    if (!ok) return;
    const p = { name: trimmed, short: short.trim() || shortOf(trimmed), time, days, ...plan, about: about.trim() || undefined, counts, icon, end, link: LINK_OF[linkChoice] };
    let hid = id;
    if (h) update(h.id, p);
    else hid = add(p);
    const off = OFFSET[choice];
    if (!h && off !== null && hid) {
      try {
        await saveAlarm(newAlarm({ label: p.name, timeMin: (time - off + 1440) % 1440, days, style: 'Notification', habitId: hid, ping: 'habit', to: 'Habit' }));
        if (notify.permission !== 'granted') toast('Habit saved. Alarm needs notification access.');
      } catch {
        toast('Habit saved. The alarm could not be set.');
      }
    }
    back('Routine');
  };
  // A save that throws must say so. Before, it failed with no sign and the screen just sat there.
  const failed = (e: unknown) => {
    console.error('HABIT_SAVE_FAIL', e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e));
    toast("Couldn't save. Try again.");
  };
  // Save with something missing: buzz, shake the part that needs you and say what is missing.
  const refuseSave = () => {
    setTried(true);
    refuse(!trimmed && nameBox, (!days.some(Boolean) || endBad) && dayBox);
  };
  const cancel = () => (dirty ? setAsking('discard') : back('Routine'));
  const remove = () => {
    if (!h) return;
    archive(h.id);
    void pauseAlarmsOfHabit(h.id);
    setAsking(null);
    toast(`${h.name} archived.`);
    back('Routine');
  };

  return (
    <Screen gap={12} footer={h ? undefined : <SaveBar label="Add habit" onPress={ok ? () => { save().catch(failed); } : refuseSave} />} header={<Header title={h ? 'Edit habit' : 'New habit'} sub={h ? h.name : 'Name it, set a time, pick days.'} onBack={cancel} back={{ label: 'Cancel', to: 'Routine' }} right={<NavBtn label="Save" onPress={ok ? () => { save().catch(failed); } : refuseSave} />} />}>
      <Nudge ref={nameBox} testID="name-box"><NameCard label="Habit" value={name} onChangeText={onName} placeholder="Gym" bg={HERO.pop} multiline={false} /></Nudge>
      {tried && !trimmed ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Name it first.</T> : null}
      {duplicate ? <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>{`You already have a habit called ${trimmed}.`}</T> : null}
      <Nudge ref={dayBox} testID="day-box"><TimeCard minutes={time} onMinutes={onStart} days={days} onDays={setDays} label={formatTime}
        footer={<T size={15} color={tried && !days.some(Boolean) ? 'danger' : 'sub'} w={tried && !days.some(Boolean) ? 600 : undefined} center accessibilityLiveRegion="polite" style={{ marginTop: 10 }}>{days.some(Boolean) ? `${daysCount(days)}. Rest days never break the streak.` : 'Pick at least one day.'}</T>} /></Nudge>
      <TimeField label="Starts" value={time} onChange={onStart} minuteStep={5} />
      <TimeField label="Ends" value={end as Min} onChange={setEnd} minuteStep={5} />
      {endBad ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>End time must be after the start.</T> : null}
      <T size={15} w={600} style={{ marginHorizontal: 4 }}>Linked to</T>
      <Pills options={LINKS} value={linkChoice} onChange={setLinkPick} />
      <Note>When you finish a Zen session or a gym day, Betterish asks to tick this.</Note>
      <Group rows={[
        { lead: <Lead name="bell" />, title: 'Alarm', trail: h ? (alarm ? 'Edit' : 'Add') : choice, chevron: true,
          onPress: h ? () => go('AlarmEdit', alarm ? { id: alarm.id } : { habit: h.id }) : () => setPicking(true) },
        { title: 'Short name', trail: <Field value={short} onChangeText={(v) => { setShortTouched(true); setShort(v); }} accessibilityLabel="Short name" placeholder="Gym" style={{ minWidth: 80, minHeight: 44, textAlign: 'right' }} /> },
        { title: 'Day plan', sub: planText(plan), trail: showPause ? 'Close' : 'Change', onPress: () => setShowPause((v) => !v) },
        { title: 'Counts toward day streak', trail: counts ? 'Yes' : 'No', onPress: () => setCounts((v) => !v) },
        { title: 'Icon', trail: icon, onPress: () => setIcon(ICONS[(ICONS.indexOf(icon) + 1) % ICONS.length]) },
      ]} />
      {noneCount ? <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>No habit counts. Your flame stays gray.</T> : null}
      {!h && choice !== 'No alarm' && notify.permission !== 'granted' ? <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>Alarm needs notification access.</T> : null}
      {showPause ? (
        <Card style={{ gap: 12 }}>
          {KINDS.map((m) => (
            <View key={m} style={{ gap: 6 }}>
              <T size={15} w={600}>{`${MODE_CHIP[m]}`}</T>
              <Pills options={m === 'Normal' ? NO_OFF : DAY_NEEDS} value={needIn(plan, m)} onChange={(n) => setPlan(withNeed(plan, m, n))} />
            </View>
          ))}
          <T size={14} lh={19} color="sub">Optional: leave it open and no streak breaks. Off: gone from the road that day.</T>
        </Card>
      ) : null}
      <Card>
        <T size={14} lh={19} color="sub">What it means, for Flick</T>
        <Field value={about} onChangeText={setAbout} placeholder="Reaching home from the office" accessibilityLabel="What it means" multiline />
      </Card>
      {h ? <Btn kind="s" label="Delete habit" color="danger" onPress={() => setAsking('delete')} /> : null}

      <Sheet open={picking} onClose={() => setPicking(false)} title="Alarm">
        <Checks rows={ALARM_CHOICES.map((c) => ({ title: c, on: c === choice, onChange: () => { setChoice(c); setPicking(false); } }))} />
      </Sheet>
      <ConfirmSheet open={asking === 'delete'} title={`Delete ${h?.name ?? 'habit'}?`}
        body={history ? `Its ${plural(history, 'day')} of history stay in your streak. It moves to Archived in The grind.` : 'It moves to Archived in The grind.'}
        confirmLabel="Delete" danger onConfirm={remove} onCancel={() => setAsking(null)} />
      <ConfirmSheet open={asking === 'discard'} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setAsking(null); back('Routine'); }} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
