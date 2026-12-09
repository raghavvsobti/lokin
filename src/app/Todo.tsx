import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { tap } from '@/features/habits/actions';
import { useTasks, type Todo as TodoT } from '@/features/tasks/store';
import { dueWord, shortDue } from '@/features/today/dates';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Check, Card, Header, Hero, IconBtn, Note, Screen, Seg, T, Track } from '@/ui';

/** Artboard: design/screens/Todo.dc.html. Tasks: work to finish, with steps. */

const SEGS = ['To do', 'Done'] as const;

function TaskRow({ t, first }: { t: TodoT; first: boolean }) {
  const { c } = useTheme();
  const toggle = useTasks((s) => s.toggleTodo);
  const sub = [t.project, t.estimate].filter(Boolean).join('. ');
  return (
    <Pressable onPress={() => { tap(); toggle(t.id); }} onLongPress={() => go('TodoEdit', { id: t.id })} accessibilityRole="checkbox" accessibilityState={{ checked: t.done }} accessibilityHint="Hold to open"
      style={{ minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Check on={t.done} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{t.title}</T>
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      <T size={15} color="sub">{t.done ? 'Done' : t.due ? shortDue(t.due) : ''}</T>
    </Pressable>
  );
}

export default function Todo() {
  const [seg, setSeg] = useState<(typeof SEGS)[number]>('To do');
  const todos = useTasks((s) => s.todos);
  const main = todos.find((t) => t.main && !t.done);
  const side = todos.filter((t) => t !== main);
  const open = side.filter((t) => !t.done).length;
  const rows = side.filter((t) => t.done === (seg === 'Done'));
  const stepsDone = main ? main.steps.filter((s) => s.done).length : 0;

  return (
    <Screen tab="today" gap={14} header={<Header title="Tasks" sub={`${open} to do${main ? ', plus 1 main quest' : ''}`} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="New task" to="TodoEdit" />} />}>
      {main ? (
        <Pressable onPress={() => go('TodoEdit', { id: main.id })} accessibilityRole="link">
          <Hero bg={HERO.lav} pad={20}>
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
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      {rows.length ? (
        <Card padH={16} padV={2}>{rows.map((t, i) => <TaskRow key={t.id} t={t} first={i === 0} />)}</Card>
      ) : (
        <Card><T color="sub">{seg === 'Done' ? 'Nothing done yet. Tick one.' : 'Nothing left. You ate.'}</T></Card>
      )}
      <Note>Side quests. Tick one and it moves to Done.</Note>
    </Screen>
  );
}

