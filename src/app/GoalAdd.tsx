import '@/features/goals/selectors';

import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { openNotifySettings, requestNotifyPermission, usePings } from '@/lib/notify';
import { live } from '@/lib/record';
import { back } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { dayKey, type Day, type Min } from '@/lib/time';
import { TrailInput } from '@/features/cards/parts';
import { addSkill } from '@/features/grow/actions';
import { pagesPerDay, parseTarget } from '@/features/goals/progress';
import { AREAS, EVERY_DAY, useGoals, type Area, type GoalProgress, type Nudge } from '@/features/goals/store';
import { MAX_PAGES, useReading } from '@/features/reading/store';
import { HERO } from '@/theme';
import { Btn, Chips, ConfirmSheet, DateField, EmptyState, Group, Header, NameCard, NavBtn, Note, Nudge as NudgeBox, Pills, refuse, Screen, Seg, Sheet, T, TimeField, Toggles, toast, type NudgeRef } from '@/ui';

/** Artboard: design/screens/GoalAdd.dc.html. Doubles as the edit screen: GoalAdd?id=... */

type Kind = 'Goal' | 'Skill' | 'Book';
const KINDS: readonly Kind[] = ['Goal', 'Skill', 'Book'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const NAME_HINT: Record<Kind, string> = { Goal: 'Run 10 km', Skill: 'Guitar', Book: 'A book on running' };
const SOURCES = ['Manual', 'Habit', 'Books'] as const;
type Source = (typeof SOURCES)[number];

export default function GoalAdd() {
  const { id, seg } = useLocalSearchParams<{ id?: string; seg?: string }>();
  const goals = useGoals((s) => s.goals);
  const existing = id ? live(goals).find((g) => g.id === id) : undefined;
  const { addGoal, updateGoal, removeGoal, restoreGoal } = useGoals.getState();
  const goalsPing = usePings((s) => s.on.goal);
  const readingPing = usePings((s) => s.on.reading);
  const habitChoices = useStat('goals.habitChoices') ?? [];
  const today = dayKey();

  const [kind, setKind] = useState<Kind>(KINDS.includes(seg as Kind) ? (seg as Kind) : 'Goal');
  const [name, setName] = useState(existing?.name ?? '');
  const [area, setArea] = useState<Area>(existing?.area ?? 'Body');
  const [target, setTarget] = useState(existing ? String(existing.target) : '');
  const [unit, setUnit] = useState(existing?.unit ?? '');
  const [source, setSource] = useState<GoalProgress>(existing?.progress ?? { mode: 'manual' });
  const [by, setBy] = useState<Day | null>(existing?.dueDay ?? null);
  const [next, setNext] = useState(existing?.nextStep ?? '');
  const [nudgeOn, setNudgeOn] = useState(!!existing?.nudge);
  const [nudgeMin, setNudgeMin] = useState<Min>(existing?.nudge?.min ?? 480);
  const [nudgeDays, setNudgeDays] = useState<boolean[]>(existing?.nudge?.days ?? EVERY_DAY);
  const [hours, setHours] = useState('');
  const [perWeek, setPerWeek] = useState('');
  const [pages, setPages] = useState('');
  // Set when Save was tapped with something missing, so each problem shows its red line.
  const [tried, setTried] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const valueBox = useRef<NudgeRef>(null);
  const dateBox = useRef<NudgeRef>(null);
  const [sheet, setSheet] = useState<'area' | 'source' | 'habit' | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [dirty, setDirty] = useState(false);
  const mark = <T_,>(set: (v: T_) => void) => (v: T_) => { setDirty(true); set(v); };

  if (id && !existing) return (
    <Screen header={<Header title="Edit goal" back={{ label: 'Cancel', to: 'Goals' }} />}>
      <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Goals') }} />
    </Screen>
  );

  const pageCount = Number(pages);
  const perDay = kind === 'Book' && by && Number.isInteger(pageCount) && pageCount > 0 ? pagesPerDay(pageCount, by, today) : null;
  const pingOff = (kind === 'Book' ? readingPing : goalsPing) === false;
  const nudge: Nudge | null = nudgeOn ? { min: nudgeMin, days: nudgeDays } : null;

  const askPermission = async () => {
    if (!nudgeOn) return;
    const r = await requestNotifyPermission();
    if (r !== 'granted') toast('Nudges are off in phone settings', { action: { label: 'Open settings', onPress: () => { openNotifySettings().catch(() => Linking.openSettings()); } } });
  };

  const t = parseTarget(target);
  const problems = (): { name?: string; target?: string; pages?: string; date?: string } => {
    const e: { name?: string; target?: string; pages?: string; date?: string } = {};
    if (!name.trim() || Array.from(name.trim()).length > 80) e.name = 'Add a name';
    if (kind === 'Goal' && (t === null || t <= 0)) e.target = 'Target must be above 0';
    if (kind === 'Skill' && !((parseTarget(hours) ?? 0) > 0)) e.target = 'Target must be above 0';
    if (kind === 'Book' && !(Number.isInteger(pageCount) && pageCount >= 1 && pageCount <= MAX_PAGES)) e.pages = 'Pages must be 1 to 5,000';
    if (!existing && by && by < today) e.date = 'Pick a date from today';
    return e;
  };
  const err = tried ? problems() : {};

  const save = async () => {
    const e = problems();
    if (e.name || e.target || e.pages || e.date) {
      setTried(true);
      refuse(!!e.name && nameBox, !!(e.target || e.pages) && valueBox, !!e.date && dateBox);
      return;
    }

    if (kind === 'Skill') {
      addSkill({ name: name.trim(), targetHours: parseTarget(hours) ?? 0, perWeek: Math.max(0, Math.round(parseTarget(perWeek) ?? 0)), nudge: nudge ? { min: nudge.min, days: nudge.days } : null });
    } else if (kind === 'Book') {
      useReading.getState().addBook({ title: name, pages: pageCount, finishByDay: by, nudgeMin: nudgeOn ? nudgeMin : null });
    } else if (existing) {
      updateGoal(existing.id, { name: name.trim(), area, unit: unit.replace(/[0-9]/g, '').trim().slice(0, 12), target: t ?? existing.target, progress: source, dueDay: by, nextStep: next.trim(), nudge });
    } else {
      addGoal({ name: name.trim(), area, unit: unit.replace(/[0-9]/g, '').trim().slice(0, 12), target: t ?? 1, progress: source, dueDay: by, nextStep: next.trim(), nudge });
    }
    haptic.success();
    askPermission().catch(() => undefined);
    back('Goals');
  };

  const remove = () => {
    if (!existing) return;
    removeGoal(existing.id);
    setConfirmRemove(false);
    toast('Goal removed.', { action: { label: 'Undo', onPress: () => restoreGoal(existing.id) } });
    back('Goals');
  };

  const cancel = () => (dirty ? setDiscard(true) : back('Goals'));
  const label = (n: string, v: string) => `${n}, ${v || 'empty'}`;
  const field = (n: string, v: string, set: (s: string) => void, hint: string, numeric?: boolean) => (
    <TrailInput value={v} onChangeText={mark(set)} placeholder={hint} accessibilityLabel={label(n, v)} keyboardType={numeric ? 'decimal-pad' : 'default'} />
  );
  const sourceName = source.mode === 'habit' ? source.habitName : source.mode === 'books' ? 'Books' : 'Manual';

  return (
    <Screen tab="learn" gap={12} header={
      <Header title={existing ? 'Edit goal' : 'Add to Brain'} back={{ label: 'Cancel', to: 'Goals' }} onBack={cancel} right={<NavBtn label="Save" onPress={() => { save().catch(() => toast("Couldn't save. Try again.")); }} />} />
    }>
      {existing ? null : <Seg options={KINDS} value={kind} onChange={mark(setKind)} />}
      <NudgeBox ref={nameBox}><NameCard label={kind} value={name} onChangeText={mark(setName)} placeholder={NAME_HINT[kind]} bg={HERO.sky} size={26} /></NudgeBox>
      {err.name ? <T size={15} lh={20} w={600} color="danger" accessibilityLiveRegion="polite">{err.name}</T> : null}

      <NudgeBox ref={valueBox}>{kind === 'Goal' ? (
        <Group rows={[
          { key: 'a', title: 'Area', trail: area, onPress: () => setSheet('area') },
          { key: 't', title: 'Target', trail: field('Target', target, setTarget, '10', true) },
          { key: 'u', title: 'Unit', trail: field('Unit', unit, setUnit, 'km') },
          { key: 's', title: 'Progress from', trail: sourceName, onPress: () => setSheet('source') },
          { key: 'n', title: 'Next step', trail: field('Next step', next, setNext, 'Run 6 km Saturday') },
        ]} />
      ) : kind === 'Skill' ? (
        <Group rows={[
          { key: 't', title: 'Target hours', trail: field('Target hours', hours, setHours, '20', true) },
          { key: 'p', title: 'Practice per week', trail: field('Practice per week', perWeek, setPerWeek, '4', true) },
        ]} />
      ) : (
        <Group rows={[
          { key: 'p', title: 'Pages', trail: field('Pages', pages, (s) => setPages(s.replace(/[^0-9]/g, '')), '280', true) },
          ...(perDay ? [{ key: 'd', title: 'Pages per day', trail: String(perDay) }] : []),
        ]} />
      )}</NudgeBox>
      {err.target ? <T size={15} lh={20} w={600} color="danger" accessibilityLiveRegion="polite">{err.target}</T> : null}
      {err.pages ? <T size={15} lh={20} w={600} color="danger" accessibilityLiveRegion="polite">{err.pages}</T> : null}
      {kind !== 'Skill' ? <NudgeBox ref={dateBox}><DateField label={kind === 'Book' ? 'Finish by' : 'By'} value={by} min={existing ? undefined : today} onChange={mark(setBy)} onClear={() => setBy(null)} placeholder="Optional" /></NudgeBox> : null}
      {err.date ? <T size={15} lh={20} w={600} color="danger" accessibilityLiveRegion="polite">{err.date}</T> : null}

      <Toggles rows={[{ title: 'Nudge me', on: nudgeOn, onChange: mark(setNudgeOn) }]} />
      {nudgeOn ? (
        <>
          <TimeField label="Nudge time" value={nudgeMin} onChange={mark(setNudgeMin)} />
          {kind !== 'Book' ? (
            <Chips options={DAYS} values={DAYS.filter((_, i) => nudgeDays[i])} onToggle={(d) => mark(setNudgeDays)(nudgeDays.map((v, i) => (DAYS[i] === d ? !v : v)))} />
          ) : null}
          {pingOff ? <Note>{kind === 'Book' ? 'Reading pings are off' : 'Goal pings are off'}</Note> : null}
        </>
      ) : null}
      <Note>Pick one next step. Then go.</Note>
      {existing ? <Btn label="Remove goal" kind="s" onPress={() => setConfirmRemove(true)} /> : null}

      <Sheet open={sheet === 'area'} onClose={() => setSheet(null)} title="Area">
        <Pills options={AREAS} value={area} onChange={(a) => { mark(setArea)(a); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet === 'source'} onClose={() => setSheet(null)} title="Progress from">
        <Pills options={SOURCES} value={(source.mode === 'habit' ? 'Habit' : source.mode === 'books' ? 'Books' : 'Manual') as Source}
          onChange={(v) => { if (v === 'Habit') { setSheet('habit'); return; } mark(setSource)(v === 'Books' ? { mode: 'books' } : { mode: 'manual' }); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet === 'habit'} onClose={() => setSheet(null)} title="Pick a habit">
        {habitChoices.length ? habitChoices.map((h) => (
          <Pressable key={h.id} accessibilityRole="button" accessibilityLabel={h.name} onPress={() => { mark(setSource)({ mode: 'habit', habitId: h.id, habitName: h.name, since: today }); setSheet(null); }} style={{ minHeight: 48, justifyContent: 'center' }}>
            <T>{h.name}</T>
          </Pressable>
        )) : <Note>Add a habit first.</Note>}
      </Sheet>
      <ConfirmSheet open={confirmRemove} title="Remove this goal?" confirmLabel="Remove" cancelLabel="Keep" danger onConfirm={remove} onCancel={() => setConfirmRemove(false)} />
      <ConfirmSheet open={discard} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setDiscard(false); back('Goals'); }} onCancel={() => setDiscard(false)} />
      <Btn label="Save goal" onPress={() => void save().catch(() => toast("Couldn't save. Try again."))} />
    </Screen>
  );
}
