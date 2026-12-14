import '@/features';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { openDay, problem, stateOf, waitLine, WHENS, type When } from '@/features/capsule/logic';
import { useCapsule } from '@/features/capsule/store';
import { formatDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, DateField, Field, Group, Header, Hero, inputStyle, Note, Nudge, Pills, refuse, Screen, Section, T, TextBtn, toast, type NudgeRef } from '@/ui';

/** Artboard: design/screens/Capsule.dc.html */

const PICKS = [...WHENS, 'Pick a date'] as const;

export default function Capsule() {
  const { c } = useTheme();
  const today = useDayKey();
  const rows = useCapsule((s) => s.capsules);
  const all = rows.filter((x) => x.deletedAt === null);
  const [text, setText] = useState('');
  const [when, setWhen] = useState<(typeof PICKS)[number]>('6 months');
  const [date, setDate] = useState<string | null>(null);
  const [fault, setFault] = useState('');
  const [reading, setReading] = useState<string | null>(null);
  const box = useRef<NudgeRef>(null);
  const dateBox = useRef<NudgeRef>(null);

  const seal = () => {
    const bad = problem(text);
    if (bad) { setFault(bad); refuse(box); return; }
    const on = when === 'Pick a date' ? date : openDay(today, when as When);
    if (!on || on <= today) { setFault('Pick a day after today.'); refuse(dateBox); return; }
    useCapsule.getState().seal(text, on);
    haptic.success();
    setText(''); setFault(''); setDate(null);
    toast(`Sealed. It opens on ${formatDay(on, 'long')}.`);
  };

  const ready = all.filter((x) => stateOf(x, today) === 'ready');
  const sealed = all.filter((x) => stateOf(x, today) === 'sealed').sort((a, b) => a.openOn.localeCompare(b.openOn));
  const opened = all.filter((x) => stateOf(x, today) === 'opened').sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0));

  return (
    <Screen header={<Header title="Time capsule" sub="Letters to future you. Sealed till the day." back={{ label: 'Today', to: 'Main' }} />} gap={16}>
      {ready.map((x) => (
        <Hero key={x.id} bg={HERO.butter} pad={20}>
          <T size={14} lh={19} w={600}>{`From you, ${formatDay(x.writtenOn, 'long')}`}</T>
          <T size={24} lh={30} w={800} title style={{ marginTop: 4 }}>A letter is ready.</T>
          <Btn label="Open it" onPress={() => { useCapsule.getState().open(x.id); setReading(x.id); haptic.success(); }} style={{ marginTop: 14 }} />
        </Hero>
      ))}

      <Nudge ref={box}>
        <Card padH={16} padV={14}>
          <T w={600}>Dear future me</T>
          <Field value={text} onChangeText={(v) => { setText(v); setFault(''); }} multiline placeholder="What should you remember? What do you hope has changed?" accessibilityLabel="Your letter" maxLength={4000}
            style={[inputStyle(c.ink, 17, 24, true), { marginTop: 8, minHeight: 120, borderRadius: 14, backgroundColor: c.fill, padding: 14 }]} />
          <T size={15} lh={20} color="sub" style={{ marginTop: 12, marginBottom: 6 }}>Open it in</T>
          <Pills options={PICKS} value={when} onChange={(v) => { setWhen(v); setFault(''); }} wrap />
          {when === 'Pick a date' ? <Nudge ref={dateBox}><DateField label="Opens on" value={date} onChange={setDate} /></Nudge> : null}
          {fault ? <T size={14} lh={19} color="danger" style={{ marginTop: 8 }}>{fault}</T> : null}
          <Btn label="Seal it" onPress={seal} style={{ marginTop: 12 }} />
        </Card>
      </Nudge>

      {sealed.length ? (<><Section title="Sealed" /><Group rows={sealed.map((x) => ({ lead: 'lock' as const, title: waitLine(x, today), sub: `Written ${formatDay(x.writtenOn, 'long')}. No peeking.` }))} /></>) : null}

      {opened.length ? <Section title="Opened" /> : null}
      {opened.map((x) => (
        <Card key={x.id} padH={16} padV={14}>
          <T size={14} lh={19} color="sub">{`Written ${formatDay(x.writtenOn, 'long')}`}</T>
          {reading === x.id
            ? <T style={{ marginTop: 6 }}>{x.text}</T>
            : <T style={{ marginTop: 6 }} numberOfLines={2}>{x.text}</T>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
            <TextBtn label={reading === x.id ? 'Show less' : 'Read it'} onPress={() => setReading(reading === x.id ? null : x.id)} />
            <TextBtn label="Delete" onPress={() => { useCapsule.getState().remove(x.id); toast('Letter deleted.'); }} />
          </View>
        </Card>
      ))}
      {all.length === 0 ? <Note>Write one today. The you who opens it will be glad you did.</Note> : null}
    </Screen>
  );
}
