import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { tap } from '@/features/habits/actions';
import { PRIORITIES, useReminder, useTasks, useTodo, type Step, type Todo } from '@/features/tasks/store';
import { addDays, longDate, shortDue, today as todayKey } from '@/features/today/dates';
import { Lead } from '@/features/today/parts';
import { back, go } from '@/lib/routes';
import { uid } from '@/lib/store';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Checks, Chips, Field, Group, Header, NameCard, NavBtn, Screen, TextBtn, Toggles, Track, type RowSpec } from '@/ui';

/** Artboard: design/screens/TodoEdit.dc.html. Task detail with steps; also the new-task screen. */

const DUE_OPTS = ['None', 'Today', 'Tomorrow', 'In 3 days', 'Next week', 'In 2 weeks'] as const;
const DUE_DAYS: Record<(typeof DUE_OPTS)[number], number | null> = { None: null, Today: 0, Tomorrow: 1, 'In 3 days': 3, 'Next week': 7, 'In 2 weeks': 14 };

const blank = (): Omit<Todo, 'id'> => ({ title: '', project: '', estimate: '', due: null, priority: 'Medium', main: false, steps: [], done: false });

export default function TodoEdit() {
  const { c } = useTheme();
  const { id, title: pre } = useLocalSearchParams<{ id?: string; title?: string }>();
  const stored = useTodo(id);
  const reminder = useReminder(stored?.reminderId);
  const { addTodo, updateTodo, removeTodo, toggleStep, addStep } = useTasks.getState();
  const [draft, setDraft] = useState<Omit<Todo, 'id'>>(() => ({ ...blank(), title: typeof pre === 'string' ? pre : '' }));
  const [stepText, setStepText] = useState('');
  const [adding, setAdding] = useState(false);
  const [pickDue, setPickDue] = useState(false);
  const [rename, setRename] = useState(false);

  const t = stored ?? draft;
  const isNew = !stored;
  const patch = (p: Partial<Todo>) => (stored ? updateTodo(stored.id, p) : setDraft((d) => ({ ...d, ...p })));
  const n = t.steps.filter((s) => s.done).length;
  const total = t.steps.length;
  const prog = total === 0 ? 'No steps yet' : n === total ? (t.main ? 'Main quest complete. You ate.' : 'All steps done. You ate.') : `${n} of ${total} steps done`;

  const onStep = (s: Step) => {
    tap();
    if (stored) toggleStep(stored.id, s.id);
    else setDraft((d) => ({ ...d, steps: d.steps.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) }));
  };
  const commitStep = () => {
    const v = stepText.trim();
    if (!v) { setAdding(false); return; }
    if (stored) addStep(stored.id, v);
    else setDraft((d) => ({ ...d, steps: [...d.steps, { id: uid(), title: v, done: false }] }));
    setStepText('');
  };
  const save = () => {
    if (!draft.title.trim()) return;
    const newId = addTodo({ ...draft, title: draft.title.trim() });
    if (newId) back('Todo');
  };

  return (
    <Screen tab="today" gap={14} header={
      <Header title={isNew ? 'New task' : t.title} sub={prog} back={{ label: 'Tasks', to: 'Todo' }}
        right={isNew ? <NavBtn label="Save" onPress={save} /> : <TextBtn label={rename ? 'Done' : 'Rename'} onPress={() => setRename((v) => !v)} />} />
    }>
      {isNew || rename ? <NameCard label="Task" value={t.title} onChangeText={(v) => patch({ title: v })} placeholder="Plan Mumbai trip" bg={HERO.lime} /> : null}
      <Track pct={total ? (n / total) * 100 : 0} h={10} color={c.tint} />
      {total ? <Checks minH={48} rows={t.steps.map((s) => ({ title: s.title, on: s.done, onChange: () => onStep(s) }))} /> : null}
      {adding ? (
        <Card padV={12}>
          <Field value={stepText} onChangeText={setStepText} placeholder="Next step" autoFocus onSubmitEditing={commitStep} submitBehavior="submit" returnKeyType="done" onBlur={commitStep} accessibilityLabel="New step" style={{ minHeight: 24 }} />
        </Card>
      ) : null}
      <Btn kind="s" label="Add a step" onPress={() => (adding ? commitStep() : setAdding(true))} />
      <Group rows={([
        { title: 'Due', trail: t.due ? longDate(t.due) : 'None', onPress: () => setPickDue((v) => !v) },
        { title: 'Priority', trail: t.priority, onPress: () => patch({ priority: PRIORITIES[(PRIORITIES.indexOf(t.priority) + 1) % PRIORITIES.length] }) },
        { title: 'Project', trail: <Field value={t.project} onChangeText={(v) => patch({ project: v })} placeholder="Add" size={15} lh={20} style={{ textAlign: 'right', color: c.sub, minWidth: 80 }} accessibilityLabel="Project" /> },
        ...(stored ? [
          { lead: <Lead name="bell" />, title: 'Remind me', trail: reminder ? shortDue(reminder.date) : 'Add', to: 'RemindEdit', onPress: () => go('RemindEdit', reminder ? { id: reminder.id } : { task: stored.id }) },
          { lead: <Lead name="pen" />, title: 'Linked note', trail: t.note || t.project || 'Add', to: 'NoteEdit' },
        ] : []),
      ] as RowSpec[])} />
      {pickDue ? (
        <Chips single options={DUE_OPTS} values={[]} onToggle={(o) => { const d = DUE_DAYS[o]; patch({ due: d == null ? null : addDays(todayKey(), d) }); setPickDue(false); }} />
      ) : null}
      {isNew ? <Toggles rows={[{ title: 'Main quest', sub: 'The one big thing. Shows on top of Tasks', on: draft.main, onChange: (v) => patch({ main: v }) }]} /> : null}
      {stored ? <View><Btn kind="s" label="Delete task" color="danger" onPress={() => { removeTodo(stored.id); back('Todo'); }} /></View> : null}
    </Screen>
  );
}
