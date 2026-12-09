import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { CAR_BLUE } from '@/features/car/colors';
import { every, isPart, status, useCar, visitTotal, type Job, type Visit } from '@/features/car/store';
import { fmtDayMonth, fmtFull, fmtMonthYear, group, rupees, span } from '@/features/home/dates';
import { pickBill, tick } from '@/features/home/device';
import { go } from '@/lib/routes';
import { Btn, Group, Header, Hero, NavBtn, Screen, Section, T, Track, type RowSpec } from '@/ui';

/** Artboard: design/screens/CarPart.dc.html. With id 'Full service' it lists every garage visit. */

const day = (v: Visit) => (v.approx ? fmtMonthYear(v.date) : fmtFull(v.date));

function billRow(v: Visit | undefined, setBill: (id: string, b: NonNullable<Visit['bill']>) => void): RowSpec {
  if (v?.bill) return { lead: 'doc', title: 'Last bill', sub: 'Scanned', to: 'Vault' };
  return { lead: 'doc', title: 'Last bill', sub: 'Not added yet', trail: v ? 'Add' : undefined, onPress: v ? async () => { const b = await pickBill(); if (b) setBill(v.id, b); } : undefined };
}

export default function CarPart() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const odo = useCar((s) => s.odo);
  const visits = useCar((s) => s.visits);
  const reminders = useCar((s) => s.reminders);
  const toggleRemind = useCar((s) => s.toggleRemind);
  const setBill = useCar((s) => s.setBill);
  const name = (id ?? 'Engine oil') as Job;

  if (!isPart(name)) {
    const list = visits.filter((v) => name === 'Full service' || v.jobs.some((j) => j.job === name));
    return (
      <Screen tab="stuff" gap={12}
        header={<Header title="Service history" sub={`${list.length} ${list.length === 1 ? 'visit' : 'visits'}`} back={{ label: 'Car check', to: 'CarCheck' }} right={<NavBtn label="Log" onPress={() => go('CarLogAdd')} />} />}>
        <Group rows={list.map((v) => ({
          key: v.id,
          title: day(v),
          sub: `At ${group(v.km)} km. ${v.garage}. ${v.jobs.map((j) => j.job).join(', ')}`,
          trail: rupees(visitTotal(v)),
        }))} />
        <Group rows={[billRow(list[0], setBill)]} />
      </Screen>
    );
  }

  const s = status({ odo, visits }, name);
  const history = visits.filter((v) => v.jobs.some((j) => j.job === name));
  const on = !!reminders[name];
  const big = !s.last ? 'Not logged' : s.overdue ? 'Overdue' : s.spec.km ? `${group(Math.max(0, s.kmLeft ?? 0))} km` : span(Math.max(0, s.daysLeft ?? 0));
  const line = !s.last
    ? 'Log the last change to start'
    : s.spec.km && s.dueDay
      ? `Or until ${fmtDayMonth(s.dueDay)}`
      : s.spec.km
        ? `At ${group(s.dueKm ?? 0)} km`
        : `Until ${fmtDayMonth(s.dueDay ?? '')}`;

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title={name} sub={every(name)} back={{ label: 'Car check', to: 'CarCheck' }} right={<NavBtn label="Edit" onPress={() => go('CarLogAdd', { part: name })} />} />}>
      <Hero bg={CAR_BLUE} pad={20}>
        <T size={15} lh={20}>Left</T>
        <T size={44} lh={48} w={800} title em={-0.03}>{big}</T>
        <T style={{ marginTop: 2, marginBottom: 12 }}>{line}</T>
        <Track pct={s.pct} h={10} color="#1d1d1f" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Log change" onPress={() => go('CarLogAdd', { part: name })} style={{ flex: 1, paddingHorizontal: 16 }} />
          <Btn label={on ? 'Reminder set' : 'Remind me'} kind="s" onPress={() => { tick(); toggleRemind(name); }} style={{ flex: 1, paddingHorizontal: 16 }} />
        </View>
      </Hero>
      {history.length ? <Section title="History" /> : null}
      {history.length ? (
        <Group rows={history.map((v) => {
          const j = v.jobs.find((x) => x.job === name);
          return { key: v.id, title: day(v), sub: `At ${group(v.km)} km. ${v.garage}`, trail: rupees(j?.price ?? 0) };
        })} />
      ) : null}
      <Group rows={[
        ...(s.spec.extra ? [{ title: s.spec.extra[0], trail: s.spec.extra[1] }] : []),
        billRow(history[0], setBill),
      ]} />
    </Screen>
  );
}
