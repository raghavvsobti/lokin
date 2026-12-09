import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { go } from '@/lib/routes';
import { Btn, Card, Group, H2, Header, Note, Screen, Seg, T } from '@/ui';
import { addDays, longLabel, shortLabel, todayIso } from '@/features/calendar/dates';
import { Choice } from '@/features/calendar/parts';
import { nextFastDay, useCalendar, type Have } from '@/features/calendar/store';
import { syncFastReminders } from '@/features/calendar/sync';

/** Artboard: design/screens/Fast.dc.html */

const HAVES = ['Fruit', 'Water', 'No water'] as const;

export default function Fast() {
  const { id, raw: rawParam } = useLocalSearchParams<{ id?: string; raw?: string }>();
  const rule = useCalendar((s) => s.fasts.find((f) => f.id === (id ?? 'ekadashi')) ?? s.fasts[0]);
  const meds = useCalendar((s) => s.meds);
  const updateFast = useCalendar((s) => s.updateFast);
  const confirmFast = useCalendar((s) => s.confirmFast);
  const moveFast = useCalendar((s) => s.moveFast);
  const [changing, setChanging] = useState(false);

  if (!rule) {
    return (
      <Screen tab="today" header={<Header title="Fast" back={{ label: 'Calendar', to: 'Calendar' }} />}>
        <Note>This fast was removed.</Note>
      </Screen>
    );
  }

  const raw = rawParam ?? nextFastDay(rule, todayIso())?.raw ?? todayIso();
  const date = rule.moved[raw] ?? raw;
  const confirmed = !rule.needsConfirm || rule.confirmed.includes(date);
  const options = [-2, -1, 0, 1, 2].map((k) => addDays(raw, k));
  const labels = options.map(shortLabel);

  const confirm = () => {
    confirmFast(rule.id, date);
    syncFastReminders().catch(() => {});
    go('Main');
  };
  const change = (label: string) => {
    const to = options[labels.indexOf(label)];
    moveFast(rule.id, raw, to);
    setChanging(false);
    syncFastReminders().catch(() => {});
  };
  const setHave = (v: Have) => updateFast(rule.id, { have: v, meal: undefined });
  const have = rule.have;

  return (
    <Screen tab="today" gap={16} header={<Header title={rule.name} sub={longLabel(date)} back={{ label: 'Calendar', to: 'Calendar' }} />}>
      <Card>
        <T lh={24}>{confirmed ? 'This date is set. Reminders follow it.' : 'Dates differ by city and tradition. Is this one right for you?'}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {!confirmed ? <Btn label="Confirm" onPress={confirm} style={{ flex: 1 }} /> : null}
          <Btn label="Change" kind="s" onPress={() => setChanging((c) => !c)} style={{ flex: 1 }} />
        </View>
        {changing ? (
          <View style={{ marginTop: 14 }}>
            <Choice options={labels} value={shortLabel(date)} onPick={change} />
          </View>
        ) : null}
      </Card>
      <Card>
        <H2 title="On this day I have" />
        <View style={{ marginTop: 12 }}>
          <Seg options={HAVES} value={have} onChange={setHave} />
        </View>
        {rule.meal ? <T size={15} lh={20} color="sub" style={{ marginTop: 8 }}>{rule.meal}</T> : null}
      </Card>
      <Group rows={[
        { title: 'Repeats', trail: rule.repeats },
        { title: 'Remind me', trail: rule.remind, onPress: () => { updateFast(rule.id, { remind: rule.remind === 'None' ? 'The evening before' : 'None' }); setTimeout(() => syncFastReminders().catch(() => {}), 0); } },
        { title: 'Meal reminders', trail: 'Paused' },
        { title: 'Water reminders', trail: rule.have === 'No water' ? 'Paused' : 'On' },
      ]} />
      {meds.map((m) => (
        <Card key={m.name}>
          <T w={600}>{`You take ${m.name} ${m.when}.`}</T>
          <T size={15} lh={20} color="sub" style={{ marginTop: 2 }}>Ask your doctor before you move or skip a dose.</T>
        </Card>
      ))}
    </Screen>
  );
}
