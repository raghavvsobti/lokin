import { DragRows } from '@/features/habits/DragRows';
import { useHabits } from '@/features/habits/store';
import { daysText, fmtTime } from '@/features/today/dates';
import { go } from '@/lib/routes';
import { Btn, Header, IconBtn, Note, Screen } from '@/ui';

/** Artboard: design/screens/Routine.dc.html */

export default function Routine() {
  const habits = useHabits((s) => s.habits);
  const move = useHabits((s) => s.move);
  return (
    <Screen tab="today" header={<Header title="The grind" sub={`${habits.length} ${habits.length === 1 ? 'habit' : 'habits'}`} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="Add habit" to="HabitAdd" />} />}>
      <DragRows
        items={habits.map((h) => ({ key: h.id, title: h.name, sub: daysText(h.days), trail: fmtTime(h.time), label: `${h.name}, ${daysText(h.days)}, ${fmtTime(h.time)}`, onPress: () => go('Habit', { id: h.id }) }))}
        onMove={move}
        footer={(editing, done) => (editing ? <Btn label="Done" onPress={done} /> : <Note>Hold and drag to reorder.</Note>)}
      />
    </Screen>
  );
}
