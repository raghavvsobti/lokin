import { useState } from 'react';
import { Linking, Pressable, TextInput, View } from 'react-native';

import { useGlow, type CardKey } from '@/features/glow/store';
import { RowsCard } from '@/features/glow/parts';
import { scheduled, useMedicine } from '@/features/medicine/store';
import { F, useTheme } from '@/theme';
import { Header, Note, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/Emergency.dc.html */

const INFO: [CardKey, string, string][] = [
  ['blood', 'Blood group', 'B+'],
  ['allergies', 'Allergies', 'Penicillin'],
  ['conditions', 'Conditions', 'Asthma'],
];
const PEOPLE: [CardKey, string, string][] = [
  ['first', 'First contact', 'Mum, +91 98450 12345'],
  ['second', 'Second contact', 'Name, phone'],
  ['doctor', 'Doctor', 'Dr Mehta, phone'],
];

/** The phone number inside 'Mum, +91 98450 12345'. */
const phoneOf = (v: string) => (v.match(/\+?[\d\s-]{6,}/)?.[0] ?? '').replace(/[\s-]/g, '');
const nameOf = (v: string) => v.split(',')[0].trim() || v;

function CardRow({ k, title, hint, first, contact }: { k: CardKey; title: string; hint: string; first?: boolean; contact?: boolean }) {
  const { c } = useTheme();
  const value = useGlow((s) => s.card[k]);
  const setCard = useGlow((s) => s.setCard);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const phone = contact ? phoneOf(value) : '';

  const start = () => { setDraft(value); setEditing(true); };
  const done = () => { setCard(k, draft.trim()); setEditing(false); };
  const press = () => (contact && phone ? Linking.openURL(`tel:${phone}`).catch(() => {}) : start());

  const st = { minHeight: 50, paddingVertical: 8, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line };
  if (editing) {
    return (
      <View style={st}>
        <T lh={22} style={{ flex: 1 }}>{title}</T>
        <TextInput autoFocus value={draft} onChangeText={setDraft} onBlur={done} onSubmitEditing={done} placeholder={hint} placeholderTextColor={c.sub} returnKeyType="done"
          accessibilityLabel={title} style={{ maxWidth: '55%', flexShrink: 1, minWidth: 120, minHeight: 34, fontFamily: F.regular, fontSize: 15, color: c.ink, textAlign: 'right' }} />
      </View>
    );
  }
  return (
    <Pressable onPress={press} onLongPress={start} accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : `${title}, add`} accessibilityHint={contact && phone ? 'Calls. Long press to edit' : 'Edit'}
      style={({ pressed }) => [st, pressed && { opacity: 0.6 }]}>
      <T lh={22} style={{ flex: 1 }}>{title}</T>
      {value
        ? <T size={15} lh={20} color="sub" style={{ maxWidth: '55%', textAlign: 'right' }}>{contact ? nameOf(value) : value}</T>
        : <T size={15} lh={20} w={600} color="sub">Add</T>}
    </Pressable>
  );
}

export default function Emergency() {
  const { c } = useTheme();
  const meds = useMedicine((s) => s.meds.filter(scheduled).map((m) => m.name).join(', '));
  return (
    <Screen tab="health" gap={16} header={<Header title="Emergency card" sub="Opens without unlocking, if you allow it" back={{ label: 'Glow', to: 'Health' }} />}>
      <Pressable onPress={() => Linking.openURL('tel:112').catch(() => {})} accessibilityRole="button"
        style={({ pressed }) => ({ minHeight: 64, borderRadius: 32, backgroundColor: c.danger, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
        <T size={20} w={700} color={c.ondanger}>Call emergency services</T>
      </Pressable>
      <RowsCard>
        {INFO.map(([k, t, h], i) => <CardRow key={k} k={k} title={t} hint={h} first={i === 0} />)}
        <View style={{ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={{ flex: 1 }}>Current medicine</T>
          <T size={15} lh={20} color="sub" style={{ maxWidth: '55%', textAlign: 'right' }}>{meds || 'None'}</T>
        </View>
      </RowsCard>
      <Section title="Call my people" />
      <RowsCard>
        {PEOPLE.map(([k, t, h], i) => <CardRow key={k} k={k} title={t} hint={h} first={i === 0} contact />)}
      </RowsCard>
      <Note>Uses the emergency number of the country you are in.</Note>
    </Screen>
  );
}
