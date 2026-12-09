import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CAR_BLUE, LOW } from '@/features/car/colors';
import { allStatus, lastJob, useCar, visitTotal, type PartStatus } from '@/features/car/store';
import { fmtShort, group, rupees } from '@/features/home/dates';
import { NumberSheet } from '@/features/home/form';
import { nextDue, useHome } from '@/features/home/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Card, Group, Header, Hero, IconBtn, Screen, Section, T, Track } from '@/ui';

/** Artboard: design/screens/CarCheck.dc.html */

function PartRow({ s, first }: { s: PartStatus; first: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => go('CarPart', { id: s.part })} accessibilityRole="link"
      style={({ pressed }) => ({ paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={600} lh={22}>{s.part}</T>
          <T size={14} lh={19} color="sub">{s.done || 'Not logged yet'}</T>
        </View>
        <T size={15} lh={20} w={s.due ? 600 : 400} color={s.due ? 'ink' : 'sub'} style={{ maxWidth: '45%', textAlign: 'right' }}>{s.left}</T>
      </View>
      <View style={{ marginTop: 8 }}><Track pct={s.pct} h={8} color={s.due ? LOW : c.tint} /></View>
    </Pressable>
  );
}

export default function CarCheck() {
  const model = useCar((s) => s.model);
  const odo = useCar((s) => s.odo);
  const visits = useCar((s) => s.visits);
  const setOdo = useCar((s) => s.setOdo);
  const puc = useHome((s) => s.chores.find((c) => c.name === 'Car PUC'));
  const [editKm, setEditKm] = useState(false);

  const parts = allStatus({ odo, visits });
  const list = [...parts.filter((p) => p.due), ...parts.filter((p) => !p.due)];
  const next = [...parts].filter((p) => p.last).sort((a, b) => b.urgency - a.urgency)[0];
  const service = lastJob({ odo, visits }, 'Full service')?.visit ?? visits[0];

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title="Car check" sub={`${model}. ${group(odo)} km`} back={{ label: 'Adulting', to: 'Home' }} right={<IconBtn icon="plus" label="Log car work" to="CarLogAdd" />} />}>
      <Hero bg={CAR_BLUE} pad={20}>
        <T size={15} lh={20}>Next up</T>
        <T size={30} lh={36} w={800} title em={-0.02} style={{ marginVertical: 2 }}>{next ? next.part : 'All caught up'}</T>
        <T style={{ marginBottom: 12 }}>{next ? next.dueLine : 'Log your first job and lokin tracks the rest'}</T>
        <Track pct={next?.pct ?? 0} h={10} color="#1d1d1f" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Log it" onPress={() => go('CarLogAdd', next ? { part: next.part } : undefined)} style={{ flex: 1, paddingHorizontal: 16 }} />
          <Btn label="Update km" kind="s" onPress={() => setEditKm(true)} style={{ flex: 1 }} />
        </View>
      </Hero>
      <Section title="Parts" />
      <Card padH={16} padV={2}>
        {list.map((s, i) => <PartRow key={s.part} s={s} first={i === 0} />)}
      </Card>
      <Group rows={[
        { lead: 'doc', title: 'Service history', sub: service ? `Last: ${service.jobs[0].job.toLowerCase()}, ${fmtShort(service.date)}` : 'Nothing logged yet', trail: service ? rupees(visitTotal(service)) : undefined, to: 'CarPart', onPress: () => go('CarPart', { id: 'Full service' }) },
        { lead: 'lock', title: 'PUC and insurance', sub: 'In your vault', trail: puc ? `PUC ${fmtShort(nextDue(puc))}` : undefined, to: 'Vault' },
      ]} />
      <NumberSheet open={editKm} title="Update km" value={odo} suffix="km" onClose={() => setEditKm(false)} onSave={setOdo} />
    </Screen>
  );
}
