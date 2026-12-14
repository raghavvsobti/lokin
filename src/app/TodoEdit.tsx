import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useNotes } from '@/features/notes/store';
import { projectsOf } from '@/features/tasks/due';
import { useReminder, useTasks, useTodo } from '@/features/tasks/store';
import { PRIORITIES, type Priority, type Step } from '@/features/tasks/types';
import { Lead } from '@/features/today/parts';
import { formatDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { live } from '@/lib/record';
import { back, go } from '@/lib/routes';
import { SaveBar } from '@/features/today/SaveBar';
import { addDays, dayKey, type Day } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { NameBox } from '@/features/shell/NameBox';
import { Btn, Card, Check, Chips, ConfirmSheet, DateField, EmptyState, Field, Group, Header, IconBtn, NavBtn, Screen, Sheet, T, Toggles, toast, Track, Nudge, refuse, type NudgeRef, type RowSpec } from '@/ui';

/** Artboard: design/screens/TodoEdit.dc.html. Task detail with steps; also the new-task screen. */

const ESTIMATES = [10, 15, 30, 45, 60, 120] as const;
const TITLE_MAX = 120;

type Draft = { title: string; project: string; estimateMin: number | null; due: Day | null; priority: Priority; main: boolean; steps: Step[] };
const blank = (title = ''): Draft => ({ title, project: '', estimateMin: null, due: null, priority: 'Medium', main: false, steps: [] });
let stepSeq = 0;

export default function TodoEdit() {
  const { c } = useTheme();
  const { id, title: pre } = useLocalSearchParams<{ id?: string; title?: string }>();
  // A new task that was kept so a reminder could be linked to it (Remind me on a new task) is edited live from then on.
  const [made, setMade] = useState<string | undefined>(undefined);
  const stored = useTodo(id ?? made);
  const all = useTasks((s) => s.todos);
  const notes = useNotes((s) => s.notes);
  const reminder = useReminder(stored?.reminderId ?? undefined);
  const note = notes.find((n) => n.id === stored?.noteId);
  const A = useTasks.getState();
  const [draft, setDraft] = useState<Draft>(() => blank(typeof pre === 'string' ? pre : ''));
  const [stepText, setStepText] = useState('');
  const [adding, setAdding] = useState(false);
  const [rename, setRename] = useState(false);
  const [sheet, setSheet] = useState<'project' | 'priority' | 'note' | null>(null);
  const [noteQuery, setNoteQuery] = useState('');
  const [asking, setAsking] = useState<'delete' | 'discard' | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  // Set when Save was tapped with no title, so the missing part turns red.
  const [tried, setTried] = useState(false);
  const nameBox = useRef<NudgeRef>(null);

  if (id && !stored) {
    return (
      <Screen tab="today" header={<Header title="Task" back={{ label: 'Tasks', to: 'Todo' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('Todo') }} />
      </Screen>
    );
  }

  const isNew = !stored;
  const t = stored ?? { ...draft, doneAt: null as number | null };
  const projects = projectsOf(live(all));
  const patch = (p: Partial<Draft>) => (stored ? A.updateTodo(stored.id, p) : setDraft((d) => ({ ...d, ...p })));
  const n = t.steps.filter((s) => s.doneAt !== null).length;
  const total = t.steps.length;
  const prog = total === 0 ? 'No steps yet' : n === total ? (t.main ? 'Main quest complete. You ate.' : 'All steps done. You ate.') : `${n} of ${total} steps done`;
  const dirty = isNew && (draft.title !== '' || draft.steps.length > 0 || draft.project !== '' || draft.due !== null);

  const onStep = (s: Step) => {
    haptic.tap();
    // The last open step of the main quest finishes it: say so once (Todo spec 8).
    if (stored?.main && stored.doneAt === null && s.doneAt === null && stored.steps.every((x) => x.id === s.id || x.doneAt !== null)) toast('Main quest done. You ate.');
    if (stored) A.toggleStep(stored.id, s.id);
    else setDraft((d) => ({ ...d, steps: d.steps.map((x) => (x.id === s.id ? { ...x, doneAt: x.doneAt === null ? 1 : null } : x)) }));
  };
  const commitStep = () => {
    const v = stepText.trim();
    if (!v) return;
    if (stored) A.addStep(stored.id, v);
    else setDraft((d) => ({ ...d, steps: [...d.steps, { id: `draft-${++stepSeq}`, title: v, doneAt: null }] }));
    setStepText('');
  };
  const removeStep = (s: Step) => (stored ? A.removeStep(stored.id, s.id) : setDraft((d) => ({ ...d, steps: d.steps.filter((x) => x.id !== s.id) })));
  const moveStep = (i: number, to: number) => {
    if (to < 0 || to >= total) return;
    if (stored) A.moveStep(stored.id, i, to);
    else setDraft((d) => { const steps = [...d.steps]; const [m] = steps.splice(i, 1); steps.splice(to, 0, m); return { ...d, steps }; });
  };
  const saveEdit = () => {
    const s = t.steps.find((x) => x.id === editing);
    if (s && editText.trim() && stored) A.renameStep(stored.id, s.id, editText.trim());
    else if (s && editText.trim()) setDraft((d) => ({ ...d, steps: d.steps.map((x) => (x.id === s.id ? { ...x, title: editText.trim() } : x)) }));
    setEditing(null);
  };
  const commit = (): string => {
    const mk = A.addTodo({ ...draft, title: draft.title.trim(), steps: draft.steps.map((s) => ({ ...s, id: `${s.id}-${Math.random().toString(36).slice(2, 6)}` })), main: false });
    if (draft.main) {
      const replaced = A.setMain(mk, true);
      if (replaced) toast(`${replaced} is no longer the main quest.`);
    }
    return mk;
  };
  const save = () => {
    if (!draft.title.trim()) {
      setTried(true);
      refuse(nameBox);
      return;
    }
    commit();
    back('Todo');
  };
  // A reminder needs a task to link to, so a new task with a title is kept first and edited live from there (spec 8).
  const remind = () => {
    if (stored) return go('RemindEdit', reminder ? { id: reminder.id } : { task: stored.id });
    if (!draft.title.trim()) return toast('Add a title first.');
    const mk = commit();
    setMade(mk);
    go('RemindEdit', { task: mk });
  };
  const linkNote = (nid: string) => { if (stored) A.updateTodo(stored.id, { noteId: nid }); setSheet(null); };
  const newNote = () => {
    if (!stored) return;
    const nid = useNotes.getState().add({ title: stored.title, taskId: stored.id });
    A.updateTodo(stored.id, { noteId: nid });
    setSheet(null);
    go('NoteEdit', { id: nid });
  };
  const setMain = (on: boolean) => {
    if (!stored) return patch({ main: on });
    const replaced = A.setMain(stored.id, on);
    if (replaced) toast(`${replaced} is no longer the main quest.`);
  };
  const del = () => {
    if (!stored) return;
    A.removeTodo(stored.id);
    setAsking(null);
    toast('Task deleted.', { action: { label: 'Undo', onPress: () => A.restoreTodo(stored.id) } });
    back('Todo');
  };
  // Finish from here without going back to the list to tick it.
  const finish = () => {
    if (!stored) return;
    haptic.tap();
    const finishing = A.toggleTodo(stored.id);
    if (!finishing) return;
    toast(stored.main ? 'Main quest done. You ate.' : `${stored.title} done.`, { action: { label: 'Undo', onPress: () => { A.toggleTodo(stored.id); } } });
    back('Todo');
  };
  const cancel = () => (dirty ? setAsking('discard') : back('Todo'));
  const title = isNew ? 'New task' : t.title;

  return (
    <Screen tab="today" gap={14} footer={isNew ? <SaveBar dock label="Add task" onPress={save} /> : undefined} header={
      <Header title={title} sub={prog} back={{ label: 'Tasks', to: 'Todo' }} onBack={cancel}
        right={isNew ? <NavBtn label="Save" onPress={save} /> : <NavBtn label={rename ? 'Done' : 'Rename'} onPress={() => setRename((v) => !v)} />} />
    }>
      {isNew || rename ? <Nudge ref={nameBox} testID="name-box"><NameBox label="Task" value={t.title} onChangeText={(v) => patch({ title: v.slice(0, TITLE_MAX) })} placeholder="Plan Mumbai trip" bg={HERO.pop} /></Nudge> : null}
      {isNew && tried && !draft.title.trim() ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Name it first.</T> : null}
      {total ? <Track pct={(n / total) * 100} h={10} color={c.tint} /> : null}
      {total ? (
        <Card padH={16} padV={2}>
          {t.steps.map((s, i) => (
            <View key={s.id} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <Pressable onPress={() => onStep(s)} accessibilityRole="checkbox" accessibilityState={{ checked: s.doneAt !== null }} accessibilityLabel={s.title}
                accessibilityActions={[{ name: 'delete', label: 'Delete step' }]} onAccessibilityAction={() => removeStep(s)}
                style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Check on={s.doneAt !== null} />
                {editing === s.id ? (
                  <Field value={editText} onChangeText={setEditText} autoFocus onSubmitEditing={saveEdit} onBlur={saveEdit} accessibilityLabel="Step name" style={{ flex: 1, minHeight: 24 }} />
                ) : <T style={{ flex: 1 }}>{s.title}</T>}
              </Pressable>
              <IconBtn icon="pen" label={`Rename ${s.title}`} onPress={() => { setEditing(s.id); setEditText(s.title); }} />
              <IconBtn icon="back" label={`Move ${s.title} up`} onPress={() => moveStep(i, i - 1)} />
              <IconBtn icon="go" label={`Move ${s.title} down`} onPress={() => moveStep(i, i + 1)} />
              <IconBtn icon="bin" label={`Delete step ${s.title}`} onPress={() => removeStep(s)} />
            </View>
          ))}
        </Card>
      ) : null}
      {adding ? (
        <Card padV={12}>
          <Field value={stepText} onChangeText={setStepText} placeholder="Next step" autoFocus onSubmitEditing={commitStep} submitBehavior="submit" returnKeyType="done" accessibilityLabel="New step" style={{ minHeight: 24 }} />
        </Card>
      ) : null}
      <Btn kind="s" label="Add a step" onPress={() => (adding ? commitStep() : setAdding(true))} />
      {stored ? <Btn label={stored.doneAt === null ? 'Mark done' : 'Reopen task'} onPress={finish} /> : null}
      <DateField label="Due" format="long" value={t.due} min={undefined} onChange={(d) => patch({ due: d })} onClear={t.due ? () => patch({ due: null }) : undefined} />
      <Chips single options={['Today', 'Tomorrow']} values={t.due === dayKey() ? ['Today'] : t.due === addDays(dayKey(), 1) ? ['Tomorrow'] : []}
        onToggle={(o) => { const d = o === 'Today' ? dayKey() : addDays(dayKey(), 1); patch({ due: t.due === d ? null : d }); }} />
      <Group rows={([
        { title: 'Priority', trail: t.priority, onPress: () => setSheet('priority') },
        { title: 'Project', trail: t.project || 'Add', onPress: () => setSheet('project') },
        { title: 'Estimate', trail: t.estimateMin ? `${t.estimateMin} min` : 'None' },
      ] as RowSpec[])} />
      <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4, marginBottom: -6 }}>Estimate. Tap one, tap again to clear.</T>
      <Chips single options={ESTIMATES.map((m) => `${m} min`)} values={t.estimateMin ? [`${t.estimateMin} min`] : []} onToggle={(o) => { const m = Number(o.split(' ')[0]); patch({ estimateMin: t.estimateMin === m ? null : m }); }} />
      <Group rows={([
        { lead: <Lead name="bell" />, title: 'Remind me', trail: reminder ? formatDay(reminder.date, 'short') : 'Add', to: 'RemindEdit', onPress: remind },
        ...(stored ? [
          { lead: <Lead name="pen" />, title: 'Linked note', trail: note ? note.title || 'Untitled' : 'Add', to: 'NoteEdit', onPress: () => (note ? go('NoteEdit', { id: note.id }) : setSheet('note')) },
        ] : []),
      ] as unknown as RowSpec[])} />
      <Toggles rows={[{ title: 'Main quest', sub: 'The one big thing. Shows on top of Tasks', on: t.main, onChange: setMain }]} />
      {stored ? <Btn kind="s" label="Delete task" color="danger" onPress={() => setAsking('delete')} /> : null}

      <Sheet open={sheet === 'note'} onClose={() => setSheet(null)} title="Link a note">
        <Field value={noteQuery} onChangeText={setNoteQuery} placeholder="Search notes" accessibilityLabel="Search notes" style={{ minHeight: 44 }} />
        {notes.filter((n) => n.deletedAt === null && !n.binnedAt && (n.title || 'Untitled').toLowerCase().includes(noteQuery.trim().toLowerCase())).slice(0, 30).map((n) => (
          <Btn key={n.id} kind="s" label={n.title || 'Untitled'} onPress={() => linkNote(n.id)} />
        ))}
        <Btn kind="s" label="New note" onPress={newNote} />
      </Sheet>
      <Sheet open={sheet === 'priority'} onClose={() => setSheet(null)} title="Priority">
        <Chips single options={PRIORITIES} values={[t.priority]} onToggle={(p) => { patch({ priority: p }); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet === 'project'} onClose={() => setSheet(null)} title="Project">
        {projects.length ? <Chips single options={projects} values={t.project ? [projects.find((p) => p.toLowerCase() === t.project.toLowerCase()) ?? t.project] : []} onToggle={(p) => { patch({ project: p }); setSheet(null); }} /> : null}
        <Field value={t.project} onChangeText={(v) => patch({ project: v })} placeholder="New project" accessibilityLabel="Project" style={{ minHeight: 44 }} />
        {t.project ? <Btn kind="s" label="No project" onPress={() => { patch({ project: '' }); setSheet(null); }} /> : null}
      </Sheet>
      <ConfirmSheet open={asking === 'delete'} title="Delete this task?" body="Its reminder goes too. You can undo for a few seconds." confirmLabel="Delete" danger onConfirm={del} onCancel={() => setAsking(null)} />
      <ConfirmSheet open={asking === 'discard'} title="Discard this task?" confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setAsking(null); back('Todo'); }} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
