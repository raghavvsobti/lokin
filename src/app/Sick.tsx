import { useState } from 'react';
import { View } from 'react-native';

import { daysBetween, fromKey } from '@/features/glow/dates';
import { activeSick, useGlow } from '@/features/glow/store';
import { daysLeft, lastDoseToday, matches, soon, useMedicine } from '@/features/medicine/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Card, H2, Header, Note, Screen, Seg, T, TextBtn } from '@/ui';

/** Artboard: design/screens/Sick.dc.html */

const SYMPTOMS = ['Fever', 'Acidity', 'Other'] as const;
type Symptom = (typeof SYMPTOMS)[number];

export default function Sick() {
  const { c } = useTheme();
  const sick = useGlow((s) => s.sick);
  const { startSick, updateSick, endSick } = useGlow.getState();
  const active = activeSick(sick);
  const meds = useMedicine((s) => s.meds);
  const [seg, setSeg] = useState<Symptom>(() => (SYMPTOMS as readonly string[]).includes(active?.what ?? '') ? (active!.what as Symptom) : 'Fever');
  const [answer, setAnswer] = useState<'' | 'yes' | 'no'>('');

  const since = active ? daysBetween(fromKey(active.start), new Date()) : 0;
  const sub = since === 0 ? 'Started today' : `Started ${since} ${since === 1 ? 'day' : 'days'} ago`;

  const pick = (v: Symptom) => {
    setSeg(v);
    if (active) updateSick(active.id, { what: v });
  };
  const respond = (a: 'yes' | 'no') => {
    setAnswer(a);
    if (!active) startSick(seg);
  };

  const med = matches(meds, seg)[0];
  let why = 'Ask a doctor or pharmacist';
  if (med) {
    const d = daysLeft(med);
    const dose = lastDoseToday(med);
    why = `${soon(med) && d != null ? `Expires in ${d} ${d === 1 ? 'day' : 'days'}` : 'In date'}. ${dose ? `Last dose logged at ${dose}` : 'No dose logged today'}`;
  }
  const seeDoctor = active?.what === 'Fever' && since >= 3;

  return (
    <Screen tab="health" gap={16}
      header={<Header title="I feel sick" sub={sub} back={{ label: 'Glow', to: 'Health' }} right={active ? <TextBtn label="I feel better" onPress={() => { endSick(active.id); setAnswer(''); }} /> : undefined} />}>
      <Card>
        <H2 title="Main symptom" />
        <View style={{ marginTop: 12 }}>
          <Seg options={SYMPTOMS} value={seg} onChange={pick} />
        </View>
      </Card>
      <Card>
        <T w={600}>Any of these right now?</T>
        <T size={15} lh={21} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Chest pain, trouble breathing, fainting, or swelling of the face or throat.</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Yes" kind="s" onPress={() => respond('yes')} style={{ flex: 1 }} />
          <Btn label="No" kind="s" onPress={() => respond('no')} style={{ flex: 1 }} />
        </View>
      </Card>
      {answer === 'yes' ? (
        <View style={{ backgroundColor: c.danger, borderRadius: 22, padding: 20 }} accessibilityLiveRegion="assertive">
          <T size={26} lh={32} w={700} color={c.ondanger}>Get emergency help now</T>
          <T color={c.ondanger} style={{ marginTop: 6, marginBottom: 16 }}>Do not wait for medicine to work.</T>
          <Btn label="Call and show my card" to="Emergency" bg="#ffffff" color="#1d1d1f" />
        </View>
      ) : null}
      {answer === 'no' ? (
        <>
          {seeDoctor ? (
            <Card>
              <T w={600}>See a doctor</T>
              <T size={15} lh={20} color="sub">Your fever has lasted {since} days.</T>
            </Card>
          ) : null}
          <Card>
            <H2 title="In your cabinet" />
            <View style={{ marginTop: 8, marginBottom: 14 }}>
              <T>{med ? med.name : 'No match'}</T>
              <T size={15} lh={20} color="sub">{why}</T>
            </View>
            <Btn label="Open saved label" kind="s" disabled={!med} onPress={med ? () => go('MedAdd', { id: med.id }) : undefined} />
          </Card>
          <Note>lokin checks expiry, allergies and your last dose first. It does not diagnose. See a doctor if a fever passes 3 days, you feel worse, or you are unsure.</Note>
        </>
      ) : null}
    </Screen>
  );
}
