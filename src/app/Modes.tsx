import { MODES, type Mode } from '@/features/habits/types';
import { tap } from '@/features/habits/actions';
import { MODE_ENDS, useMode, useToday } from '@/features/today/store';
import { Checks, Group, Header, Note, Screen } from '@/ui';

/** Artboard: design/screens/Modes.dc.html */

const SUB: Record<Mode, string> = {
  Normal: 'Everything on',
  Travel: 'Gym and office rest. Local time',
  Sick: 'Only medicine, water and rest',
  Fasting: 'Meal reminders follow your fast',
  Holiday: 'Office rests',
};

export default function Modes() {
  const mode = useMode();
  const end = useToday((s) => s.modeEnd);
  const setMode = useToday((s) => s.setMode);
  const setEnd = useToday((s) => s.setModeEnd);
  const nextEnd = () => setEnd(MODE_ENDS[(MODE_ENDS.indexOf(end) + 1) % MODE_ENDS.length]);
  return (
    <Screen tab="today" header={<Header title="Pick your mode" sub="Streaks pause. They never die." back={{ label: 'Today', to: 'Main' }} />}>
      <Checks rows={MODES.map((m) => ({ title: m, sub: SUB[m], on: m === mode, onChange: () => { tap(); setMode(m); } }))} />
      <Group rows={[
        { title: 'Ends', trail: end, onPress: nextEnd },
        { title: 'Morning and night review', to: 'Brief' },
      ]} />
      <Note>Medicine alarms stay on unless you turn them off.</Note>
    </Screen>
  );
}
