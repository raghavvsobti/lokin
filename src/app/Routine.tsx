import { AccessibilityInfo } from 'react-native';

import { DragRows } from '@/features/habits/DragRows';
import { useHabits } from '@/features/habits/store';
import { isPaused, isSkipped } from '@/features/habits/streak';
import { daysText } from '@/features/today/dates';
import { useToday } from '@/features/today/store';
import { formatTime, plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { Btn, Card, EmptyState, Group, Header, IconBtn, Note, Screen, Section } from '@/ui';

/** Artboard: design/screens/Routine.dc.html */

export default function Routine() {
  const habits = useHabits((s) => s.habits);
  const archived = useHabits((s) => s.archived);
  const move = useHabits((s) => s.move);
  const restore = useHabits((s) => s.restore);
  const modes = useToday((s) => s.modeDays);
  const skips = useHabits((s) => s.skips);
  const now = useDayKey();
  const moveAnnounced = (from: number, to: number) => {
    move(from, to);
    const name = habits[from]?.name;
    if (name) AccessibilityInfo.announceForAccessibility(`${name} moved to ${to + 1} of ${habits.length}.`);
  };
  const sub = (h: (typeof habits)[number]) => [daysText(h.days), isPaused(h, now, modes) ? 'Paused today' : null, h.counts ? null : 'Not counted'].filter(Boolean).join('. ');
  return (
    <Screen tab="today" header={<Header title="The grind" sub={plural(habits.length, 'habit')} back={{ label: 'Today', to: 'Main' }} right={<IconBtn icon="plus" label="Add habit" to="HabitAdd" />} />}>
      {habits.length === 0 ? (
        <Card><EmptyState icon="today" title="No habits yet. Add your first one." action={{ label: 'Add a habit', to: 'HabitAdd' }} /></Card>
      ) : (
        <DragRows
          items={habits.map((h) => ({ key: h.id, title: h.name, sub: sub(h), trail: isSkipped({ skips }, h.id, now) ? 'Skipped' : formatTime(h.time), dim: isSkipped({ skips }, h.id, now), label: `${h.name}, ${sub(h)}, ${formatTime(h.time)}`, onPress: () => go('Habit', { id: h.id }) }))}
          onMove={moveAnnounced}
          footer={(editing, done) => (editing ? <Btn label="Done" onPress={done} /> : <Note>Hold and drag to reorder.</Note>)}
        />
      )}
      {archived.length ? (
        <>
          <Section title="Archived" />
          <Group rows={archived.map((h) => ({ key: h.id, title: h.name, sub: 'Streak kept. Not scheduled.', trail: 'Restore', onPress: () => restore(h.id) }))} />
        </>
      ) : null}
    </Screen>
  );
}
