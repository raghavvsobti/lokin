import { useState } from 'react';

import { haptic } from '@/lib/haptics';
import { MODES, type Mode } from '@/features/habits/types';
import { useHabits } from '@/features/habits/store';
import { useStat } from '@/lib/stats';
import { MODE_CHIP, MODE_ENDS, MODE_SUB, useMode, useToday, type ModeEnd } from '@/features/today/store';
import { formatDay, plural } from '@/lib/format';
import { addDays, dayKey, useDayKey, type Day } from '@/lib/time';
import { Checks, ConfirmSheet, DateField, Group, Header, Note, Screen, Sheet } from '@/ui';

/** Artboard: design/screens/Modes.dc.html */

const endText = (end: ModeEnd, until: string) => (end === 'Pick a date' && until ? formatDay(until, 'short') : end);

/** How long, inside the confirm line: "Pause 3 habits for a week?" */
const SPAN: Record<Exclude<ModeEnd, 'Pick a date'>, string> = { Tonight: 'today', 'Tomorrow night': 'two days', 'In 3 days': '3 days', 'In a week': 'a week' };
const spanText = (end: ModeEnd, until: string) => (end === 'Pick a date' ? `until ${until ? formatDay(until, 'short') : 'tonight'}` : `for ${SPAN[end]}`);

export default function Modes() {
  const mode = useMode();
  const end = useToday((s) => s.modeEnd);
  const until = useToday((s) => s.modeUntil);
  const setMode = useToday((s) => s.setMode);
  const setEnd = useToday((s) => s.setModeEnd);
  const setUntil = useToday((s) => s.setModeUntil);
  const habits = useHabits((s) => s.habits);
  const today = useDayKey();
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState<Mode | null>(null);

  const known = useStat('calendar.dayKind', today);
  const why = known && known.mode === mode ? known.why : null;

  const pausing = (m: Mode) => habits.filter((h) => h.pauseIn.includes(m)).length;
  const choose = (m: Mode) => {
    if (m === mode) return;
    if (m !== 'Normal' && pausing(m) > 0) setAsking(m);
    else { haptic.tap(); setMode(m); }
  };

  return (
    <Screen tab="today" header={<Header title="Pick your mode" sub="Streaks pause. They never die." back={{ label: 'Today', to: 'Main' }} />}>
      <Checks rows={MODES.map((m) => ({ title: m, sub: m === mode && why ? `Today: ${why}` : MODE_SUB[m], on: m === mode, onChange: () => choose(m) }))} />
      <Group rows={[
        ...(mode === 'Normal' ? [] : [{ title: 'Ends', trail: endText(end, until), onPress: () => setPicking(true) }]),
        { title: 'Day plans', sub: 'What is a must, optional or off on each kind of day', to: 'DayPlans' },
        { title: 'Morning and night review', to: 'Brief' },
      ]} />
      <Note>Fasts, days off and public holidays switch the mode for you. Pick another one here and yours wins.</Note>
      <Note>Medicine alarms stay on unless you turn them off.</Note>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Ends">
        <Checks rows={MODE_ENDS.filter((e) => e !== 'Pick a date').map((e) => ({ title: e, on: e === end, onChange: () => { setEnd(e); setPicking(false); } }))} />
        <DateField label="Pick a date" value={end === 'Pick a date' ? (until as Day) : null} min={today} max={addDays(dayKey(), 365)} onChange={(d) => { setUntil(d); setPicking(false); }} />
      </Sheet>
      <ConfirmSheet
        open={asking !== null}
        title={asking ? `Pause ${plural(pausing(asking), 'habit')} ${spanText(end, until)}?` : ''}
        body={asking ? `${MODE_CHIP[asking]}. Streaks pause. They never die.` : undefined}
        confirmLabel="Pause"
        onConfirm={() => { if (asking) { haptic.tap(); setMode(asking); } setAsking(null); }}
        onCancel={() => setAsking(null)}
      />
    </Screen>
  );
}
