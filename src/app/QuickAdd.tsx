import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useHabits } from '@/features/habits/store';
import { QuickGrid } from '@/features/quick/QuickGrid';
import { useSquad } from '@/features/squad/store';
import { useTasks } from '@/features/tasks/store';
import '@/features/habits/selectors';
import { applyIntent, mealReplaced, QuickError } from '@/features/shell/quickActions';
import { destination, parse, validate, type QuickCtx, type QuickIntent } from '@/features/shell/quickParse';
import { useWater } from '@/features/water/store';
import { readPermission } from '@/lib/notify/permissions';
import { go } from '@/lib/routes';
import { now, useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Field, Group, Header, Note, Screen, Section, Sheet, T, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/QuickAdd.dc.html */

export default function QuickAdd() {
  const { c } = useTheme();
  const habits = useHabits((s) => s.habits);
  const people = useSquad((s) => s.people);
  const glass = useWater((s) => s.glass);
  const bottle = useWater((s) => s.bottle);
  const clock = useNow(30_000);
  // Search hands over what was typed ("Add it instead"). Capped, and only ever used as starting text.
  const given = useLocalSearchParams<{ text?: string }>().text;
  const [text, setText] = useState(() => (typeof given === 'string' ? given.slice(0, 200) : ''));
  const [error, setError] = useState<string>();
  const [pick, setPick] = useState<Extract<QuickIntent, { kind: 'squad' }> | null>(null);
  // Set when Save was tapped with nothing to file, so the missing part turns red.
  const [tried, setTried] = useState(false);
  const inputBox = useRef<NudgeRef>(null);
  const leave = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(leave.current), []);

  const ctx = (at: number): QuickCtx => ({
    habits: habits.filter((h) => (h as { deletedAt?: number | null }).deletedAt == null),
    people: people.filter((p) => (p as { deletedAt?: number | null }).deletedAt == null),
    glassMl: glass, bottleMl: bottle, now: at,
  });
  const result = parse(text, ctx(clock));
  const intent = result.intent;
  const problem = result.error ?? (intent ? validate(intent) : null);
  const line = intent ? destination(intent, clock, { replaces: intent.kind === 'food' ? mealReplaced() : null }) : 'Type something';

  const file = async (i: QuickIntent) => {
    try {
      const undo = applyIntent(i, now());
      const dest = destination(i, now());
      const granted = i.kind !== 'remind' || (await readPermission().catch(() => 'denied')) === 'granted';
      toast(i.kind === 'remind' && !granted ? 'Saved. Pings are off, so it will not ring.' : `Added to ${dest}.`, { action: { label: 'Undo', onPress: undo } });
      setText('');
      setError(undefined);
      clearTimeout(leave.current);
      leave.current = setTimeout(() => go('Main'), 1000);
    } catch (e) {
      setError(e instanceof QuickError ? e.message : 'Could not save. Try again.');
    }
  };

  const save = () => {
    // Read the phrase again now: midnight may have passed since the preview.
    const fresh = parse(text, ctx(now()));
    const bad = fresh.intent ? validate(fresh.intent) : null;
    if (!fresh.intent || bad) {
      setTried(true);
      setError(fresh.error ?? bad ?? undefined);
      refuse(inputBox);
      return;
    }
    if (fresh.intent.kind === 'squad' && !fresh.intent.personId) return setPick(fresh.intent);
    void file(fresh.intent);
  };

  // Plain text lands in notes. A thing to do should not need a trip to Tasks first.
  const asTask = () => {
    const title = text.trim().slice(0, 120);
    if (!title) return;
    const id = useTasks.getState().addTodo({ title });
    toast('Added to Tasks.', { action: { label: 'Undo', onPress: () => useTasks.getState().removeTodo(id) } });
    setText('');
    setError(undefined);
    clearTimeout(leave.current);
    leave.current = setTimeout(() => go('Main'), 1000);
  };

  const first = people.find((p) => (p as { deletedAt?: number | null }).deletedAt == null);
  const habit = habits.find((h) => (h as { deletedAt?: number | null }).deletedAt == null);
  const phrases: [string, string][] = [
    ...(first ? [[`spoke to ${first.name.split(' ')[0]}`, 'Squad'] as [string, string]] : []),
    ['drank 500 ml', 'Water'],
    ['ate out, pizza', 'Food'],
    ['buy milk', 'Shopping'],
    ...(habit ? [[`${habit.name.toLowerCase()} done`, 'The grind'] as [string, string]] : []),
    ['idea: family quiz', 'Ideas'],
    ['remind me to stretch in 30 minutes', 'Reminders'],
  ];

  return (
    <Screen header={<Header title="Spill it" sub="Type it. We file it." back={{ label: 'Today', to: 'Main' }} />}>
      <Card pad={20}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 8 }}>What happened?</T>
        <Nudge ref={inputBox} testID="input-box"><Field value={text} onChangeText={(t) => { setText(t.replace(/[\r\n]+/g, ' ')); setError(undefined); }} placeholder="drank 500 ml" size={26} lh={32} autoFocus accessibilityLabel="What happened?"
          returnKeyType="done" blurOnSubmit onSubmitEditing={save} style={{ minHeight: 64 }} /></Nudge>
        <View style={{ marginTop: 8, marginBottom: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <T color="sub">Goes to</T>
          <T w={600} style={{ flexShrink: 1, textAlign: 'right' }} accessibilityLiveRegion="polite">{line}</T>
        </View>
        {intent?.kind === 'note' && intent.reason === 'no-person' ? <Btn kind="s" label={`Add ${intent.missing} to Squad`} onPress={() => go('PersonAdd', { name: intent.missing ?? '' })} style={{ marginBottom: 10 }} /> : null}
        {intent?.kind === 'note' && intent.reason === 'no-habit' ? <Btn kind="s" label="Add habit" onPress={() => go('HabitAdd', { name: intent.missing ?? '' })} style={{ marginBottom: 10 }} /> : null}
        {problem || error || (tried && !text.trim()) ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginBottom: 10 }}>{error ?? problem ?? 'Type something first.'}</T> : null}
        <Btn label="Save" onPress={save} />
        {intent?.kind === 'note' && intent.reason === 'plain' && text.trim() ? <Btn kind="s" label="Save as a task" onPress={asTask} style={{ marginTop: 10 }} /> : null}
      </Card>
      <Section title="Quick actions" />
      <QuickGrid />
      <Section title="Phrases it knows" />
      <Group rows={phrases.map(([p, d]) => ({ title: p, trail: d, onPress: () => setText(p) }))} />
      {!first ? <Group rows={[{ title: 'spoke to [name]', trail: 'Squad', onPress: () => setText('spoke to ') }]} /> : null}
      <Note>Anything else lands in notes.</Note>
      <Sheet open={pick !== null} onClose={() => setPick(null)} title={`Which ${pick?.name.split(' ')[0] ?? ''}?`}>
        {pick?.candidates.map((p) => (
          <Btn key={p.id} kind="s" label={p.name} onPress={() => { const i: QuickIntent = { ...pick, name: p.name, personId: p.id }; setPick(null); void file(i); }} />
        ))}
      </Sheet>
    </Screen>
  );
}
