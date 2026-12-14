import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { sortOpen } from '@/features/tasks/due';
import { useTasks } from '@/features/tasks/store';
import type { Todo as TodoT } from '@/features/tasks/types';
import { dueWord, shortDue } from '@/features/today/dates';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { diffDays, useDayKey, type Day } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Check, Card, ConfirmSheet, EmptyState, Field, Header, Hero, IconBtn, Note, Screen, Seg, T, toast, Track } from '@/ui';

/** Artboard: design/screens/Todo.dc.html. Tasks: work to finish, with steps. */

const SEGS = ['To do', 'Done'] as const;

function sub(t: TodoT, today: Day): string {
  const late = t.doneAt === null && t.due !== null && t.due < today ? `Late, ${diffDays(t.due, today)}d` : null;
  return [t.project, t.estimateMin ? `${t.estimateMin} min` : null, late].filter(Boolean).join('. ');
}

function TaskRow({ t, first, today }: { t: TodoT; first: boolean; today: Day }) {
  const { c } = useTheme();
  const toggle = useTasks((s) => s.toggleTodo);
  const done = t.doneAt !== null;
  const line = sub(t, today);
  const tick = () => {
    haptic.tap();
    const finishing = toggle(t.id);
    toast(finishing ? (t.main ? 'Main quest done. You ate.' : `${t.title} done.`) : `${t.title} reopened.`, { action: { label: 'Undo', onPress: () => { toggle(t.id); } } });
  };
  return (
    <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={tick} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${t.title}, ${done ? 'done' : 'not done'}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -8 }}>
        <Check on={done} />
      </Pressable>
      <Pressable onPress={() => go('TodoEdit', { id: t.id })} accessibilityRole="link" accessibilityLabel={`Open ${t.title}`} style={{ flex: 1, minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T lh={22}>{t.title}</T>
          {line ? <T size={14} lh={19} color="sub">{line}</T> : null}
        </View>
        <T size={15} color="sub">{done ? 'Done' : t.due ? shortDue(t.due) : ''}</T>
      </Pressable>
    </View>
  );
}

export default function Todo() {
  const [seg, setSeg] = useState<(typeof SEGS)[number]>('To do');
  const [clearing, setClearing] = useState(false);
  const [draft, setDraft] = useState('');
  const addTodo = useTasks((s) => s.addTodo);
  const removeTodo = useTasks((s) => s.removeTodo);
  const today = useDayKey();
  const all = useTasks((s) => s.todos);
  const clearDone = useTasks((s) => s.clearDone);
  const todos = live(all);
  const main = todos.find((t) => t.main && t.doneAt === null);
  const side = todos.filter((t) => t !== main);
  const open = side.filter((t) => t.doneAt === null);
  const done = side.filter((t) => t.doneAt !== null).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const rows = seg === 'Done' ? done : sortOpen(open, today);
  // One line at the top: type, Enter, done. The full form is one tap away on the row.
  const quickAdd = () => {
    const title = draft.trim();
    if (!title) return;
    const id = addTodo({ title: title.slice(0, 120) });
    setDraft('');
    setSeg('To do');
    haptic.tap();
    toast('Added. Tap it to set a date.', { action: { label: 'Undo', onPress: () => removeTodo(id) } });
  };
  const stepsDone = main ? main.steps.filter((s) => s.doneAt !== null).length : 0;

  return (
    <Screen tab="today" gap={14} header={<Header title="Tasks" sub={`${open.length} to do${main ? ', plus 1 main quest' : ''}`} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="New task" to="TodoEdit" />} />}>
      {main ? (
        <Pressable onPress={() => go('TodoEdit', { id: main.id })} accessibilityRole="link" accessibilityLabel={`Main quest, ${main.title}`}>
          <Hero bg={HERO.sky} pad={20}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T size={15} lh={20} color="sub">Main quest</T>
              {main.due ? <T size={15} lh={20} color="sub">{`Due ${dueWord(main.due)}`}</T> : null}
            </View>
            <T size={28} lh={34} w={700} title em={-0.02} style={{ marginTop: 6, marginBottom: 14 }}>{main.title}</T>
            <Track pct={main.steps.length ? (stepsDone / main.steps.length) * 100 : 0} h={8} />
            <T size={15} lh={20} style={{ marginTop: 8 }}>{main.steps.length ? `${stepsDone} of ${main.steps.length} steps done` : 'No steps yet'}</T>
          </Hero>
        </Pressable>
      ) : null}
      <Card padH={16} padV={4}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Field value={draft} onChangeText={(t) => setDraft(t.replace(/[\r\n]+/g, ' '))} placeholder="Add a task" accessibilityLabel="Task title" returnKeyType="done" blurOnSubmit onSubmitEditing={quickAdd} maxLength={120} style={{ flex: 1, minHeight: 44 }} />
          <IconBtn icon="plus" label="Add task" onPress={quickAdd} />
        </View>
      </Card>
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      {rows.length ? (
        <Card padH={16} padV={2}>{rows.map((t, i) => <TaskRow key={t.id} t={t} first={i === 0} today={today} />)}</Card>
      ) : (
        <Card>
          {seg === 'Done' ? <T color="sub">Nothing done yet. Tick one.</T> : todos.length === 0 && !main ? <EmptyState icon="tick" title="No tasks yet." body="One small thing is a fine start." action={{ label: 'Add a task', to: 'TodoEdit' }} /> : <T color="sub">Nothing left. You ate.</T>}
        </Card>
      )}
      {seg === 'Done' && done.length ? <T size={15} color="sub" onPress={() => setClearing(true)} accessibilityRole="button" style={{ minHeight: 44, textAlignVertical: 'center' }}>Clear done</T> : null}
      {rows.length && seg === 'To do' ? <Note>Side quests. Tick one and it moves to Done.</Note> : null}
      <ConfirmSheet open={clearing} title="Clear done?" body="Tasks done more than 7 days ago are archived. Newer ones stay." confirmLabel="Clear" onCancel={() => setClearing(false)}
        onConfirm={() => { const n = clearDone(); setClearing(false); toast(n ? `${n} archived.` : 'Nothing older than 7 days.'); }} />
    </Screen>
  );
}
