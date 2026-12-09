import { useState } from 'react';
import { View } from 'react-native';

import { slotNow, useGlow } from '@/features/glow/store';
import { tickHabit } from '@/features/habits/actions';
import { useHabits } from '@/features/habits/store';
import { isDone } from '@/features/habits/streak';
import { useLists } from '@/features/lists/store';
import { useNotes } from '@/features/notes/store';
import { useSquad } from '@/features/squad/store';
import { useTasks } from '@/features/tasks/store';
import { addDays, today as todayKey } from '@/features/today/dates';
import { destination, parse, type Intent } from '@/features/today/parse';
import { useWater } from '@/features/water/store';
import { go } from '@/lib/routes';
import { uid } from '@/lib/store';
import { useTheme } from '@/theme';
import { Btn, Card, Field, Group, Note, Screen, Section, T, Header } from '@/ui';

/** Artboard: design/screens/QuickAdd.dc.html */

const PHRASES: [string, string][] = [
  ['spoke to Asha', 'Squad'],
  ['ate out, pizza', 'Food'],
  ['buy milk', 'Shopping'],
  ['gym done', 'The grind'],
  ['idea: family quiz', 'Ideas'],
];

function note(text: string, folder: string | null) {
  const n = useNotes.getState();
  const id = n.create(folder);
  n.update(id, { title: text, blocks: [{ id: uid(), type: 'text', text, style: 'Body', marks: [] }] });
}

/** Files the parsed phrase where it belongs. */
function apply(i: Intent) {
  switch (i.kind) {
    case 'water': useWater.getState().add(i.ml); return;
    case 'squad': {
      const p = useSquad.getState().people.find((x) => x.name.toLowerCase().split(' ')[0] === i.name.toLowerCase().split(' ')[0]);
      if (p) useSquad.getState().spoke(p.id);
      else note(`Spoke to ${i.name}`, null);
      return;
    }
    case 'food': useGlow.getState().setMeal(slotNow().slot, { place: i.place, food: i.food }); return;
    case 'shopping': useLists.getState().addShop({ name: i.item, aisle: 'Other', qty: 1, note: '' }); return;
    case 'habit': if (!isDone(useHabits.getState(), i.id, todayKey())) tickHabit(i.id, todayKey(), false); return;
    case 'idea': note(i.text, 'ideas'); return;
    case 'remind': {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const date = i.tomorrow || (i.minutes != null && i.minutes <= nowMin) ? addDays(todayKey(), 1) : todayKey();
      useTasks.getState().saveReminder({ title: i.text, from: '', trigger: 'Time', date, time: i.minutes, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Personal', note: '', notifIds: [] });
      return;
    }
    case 'note': note(i.text, null);
  }
}

export default function QuickAdd() {
  const { c } = useTheme();
  const habits = useHabits((s) => s.habits);
  const glass = useWater((s) => s.glass);
  const bottle = useWater((s) => s.bottle);
  const [text, setText] = useState('');
  const intent = parse(text, habits, glass, bottle);

  const save = () => {
    if (!intent) return;
    apply(intent);
    setText('');
    go('Main');
  };

  return (
    <Screen tab="today" header={<Header title="Spill it" sub="Type or say it. We file it." back={{ label: 'Today', to: 'Main' }} />}>
      <Card pad={20}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 8 }}>What happened?</T>
        <Field value={text} onChangeText={setText} placeholder="drank 500 ml" size={26} lh={32} multiline autoFocus accessibilityLabel="What happened?" style={{ minHeight: 64 }} />
        <View style={{ marginTop: 8, marginBottom: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <T color="sub">Goes to</T>
          <T w={600} style={{ flexShrink: 1, textAlign: 'right' }}>{intent ? destination(intent) : 'Type something'}</T>
        </View>
        <Btn label="Save" onPress={save} disabled={!intent} />
      </Card>
      <Section title="Phrases it knows" />
      <Group rows={PHRASES.map(([p, d]) => ({ title: p, trail: d, onPress: () => setText(p) }))} />
      <Note>Anything else lands in notes.</Note>
    </Screen>
  );
}
