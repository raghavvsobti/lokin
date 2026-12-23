import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CAR_BLUE } from '@/features/car/colors';
import { everyText, status, visitTotal, newestVisit } from '@/features/car/logic';
import { isPart, useCar, useVehicle, type Part, type Visit } from '@/features/car/store';
import { Gone, NumberSheet } from '@/features/care/form';
import { openFile } from '@/features/care/auth';
import { failLine } from '@/features/care/media';
import { explainGate, pingGate } from '@/features/care/pings';
import { fullDay, monthYear, shortDay } from '@/features/care/util';
import { formatDistance, formatMoney, plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { live } from '@/lib/record';
import { pickFile } from '@/lib/media';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { Btn, Card, ConfirmSheet, Field, Group, Header, Hero, NavBtn, Screen, Section, Sheet, T, toast, Track } from '@/ui';
import { useHeroInk } from '@/theme';

/** Artboard: design/screens/CarPart.dc.html. With id 'Full service' or 'Wash' it lists every garage visit for it. */

const when = (v: Visit, today: string) => (v.approx ? monthYear(v.date, 'long') : fullDay(v.date, 'long') || shortDay(v.date, today));

export default function CarPart() {
  const hi = useHeroInk();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const today = useDayKey();
  const vehicle = useVehicle();
  const readings = useCar((s) => s.readings);
  const visits = useCar((s) => s.visits);
  const [intervals, setIntervals] = useState<'menu' | 'dist' | 'months' | null>(null);
  const [spec, setSpec] = useState<string | null>(null);
  const [dropping, setDropping] = useState<Visit | null>(null);
  const [off, setOff] = useState(false);
  const name = id ?? '';
  const back = { label: 'Car check', to: 'CarCheck' };

  // No id: the layout is already sending us to the list, so show nothing instead of flashing an error.
  if (!name) return <Screen tab="stuff">{null}</Screen>;
  if (!vehicle || (!isPart(name) && name !== 'Full service' && name !== 'Wash')) {
    return <Gone title="Car check" line="This part is gone." back={back} />;
  }
  const unit = vehicle.unit;
  const mine = live(visits).filter((v) => v.vehicleId === vehicle.id).sort(newestVisit);
  const bill = (v?: Visit) => {
    const attach = async () => {
      if (!v) return;
      const r = await pickFile({ feature: 'car', types: ['application/pdf', 'image/*'] });
      if (r.ok) useCar.getState().updateVisit(v.id, { bill: r.value });
      else { const l = failLine(r.reason, 'file'); if (l) toast(l); }
    };
    if (v?.bill) {
      const b = v.bill;
      return { lead: 'doc' as const, title: 'Last bill', sub: b.name ?? 'File', trail: 'Open', onPress: async () => { if (!(await openFile(b))) toast("Couldn't open the bill."); } };
    }
    return { lead: 'doc' as const, title: 'Last bill', sub: 'Not added yet', trail: v ? 'Add' : undefined, onPress: v ? attach : undefined };
  };

  const onDelete = (v: Visit) => {
    useCar.getState().removeVisit(v.id);
    toast('Visit deleted', { ms: 6000, action: { label: 'Undo', onPress: () => useCar.getState().restoreVisit(v.id) } });
  };

  if (!isPart(name)) {
    const list = mine.filter((v) => v.jobs.some((j) => j.job === name));
    return (
      <Screen tab="stuff" gap={12}
        header={<Header title={name === 'Wash' ? 'Washes' : 'Service history'} sub={plural(list.length, 'visit')} back={back} right={<NavBtn label="Log" onPress={() => go('CarLogAdd', { part: name })} />} />}>
        {list.length ? (
          <Group rows={list.map((v) => {
            const total = visitTotal(v);
            return {
              key: v.id, title: when(v, today),
              sub: `At ${formatDistance(v.odometer, unit)}.${v.garage ? ` ${v.garage}.` : ''} ${v.jobs.map((j) => j.label ?? j.job).join(', ')}`,
              trail: total ? formatMoney(total) : undefined, onPress: () => go('CarLogAdd', { visitId: v.id }),
            };
          })} />
        ) : <T color="sub">Nothing logged yet.</T>}
        <Group rows={[bill(list[0])]} />
      </Screen>
    );
  }

  const part: Part = name;
  const data = { vehicle, readings: live(readings).filter((r) => r.vehicleId === vehicle.id), visits: mine };
  const s = status(data, part, today);
  const history = mine.filter((v) => v.jobs.some((j) => j.job === part));
  const on = !!vehicle.reminders[part];
  const iv = vehicle.intervals[part] ?? {};
  const line = !s.last ? 'Log the last change to start' : s.dueKm && s.dueDay ? `Or until ${fullDay(s.dueDay, 'short')}` : s.dueKm ? `At ${formatDistance(s.dueKm, unit)}` : `Until ${fullDay(s.dueDay ?? today, 'short')}`;

  const remind = async () => {
    if (on) return setOff(true);
    const gate = await pingGate('car');
    if (gate !== 'ok') { explainGate(gate, 'car'); return; }
    useCar.getState().setReminder(vehicle.id, part, true);
    haptic.success();
    toast(s.guessed ? 'Reminder set. Betterish guesses your pace until you update the km a few times.' : 'Reminder set');
  };
  const setInterval = (p: { distance?: number; months?: number }) =>
    useCar.getState().updateVehicle(vehicle.id, { intervals: { ...vehicle.intervals, [part]: { ...iv, ...p } } });
  const note = vehicle.notes[part];

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title={part} sub={everyText(iv, unit)} back={back} right={<NavBtn label="Intervals" onPress={() => setIntervals('menu')} />} />}>
      <Hero bg={CAR_BLUE} pad={20}>
        <T size={15} lh={20}>Left</T>
        <T size={44} lh={48} w={800} title em={-0.03}>{s.last ? s.big : 'Not logged'}</T>
        <T style={{ marginTop: 2, marginBottom: 12 }}>{line}</T>
        {s.last ? <Track pct={s.pct} h={10} color={hi.ink} /> : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Log change" onPress={() => go('CarLogAdd', { part })} style={{ flex: 1, paddingHorizontal: 16 }} />
          <Btn label={on ? 'Reminder set' : 'Remind me'} kind="s" onPress={remind} style={{ flex: 1, paddingHorizontal: 16 }} />
        </View>
      </Hero>
      {history.length ? <Section title="History" /> : null}
      {history.length ? (
        <Group rows={history.map((v) => {
          const j = v.jobs.find((x) => x.job === part);
          const price = j?.price ?? (v.jobs.length === 1 ? visitTotal(v) : undefined);
          const total = !j?.price && visitTotal(v);
          return {
            key: v.id, title: when(v, today), sub: `At ${formatDistance(v.odometer, unit)}.${v.garage ? ` ${v.garage}` : ''}`,
            trail: price ? formatMoney(price) : total ? `Visit total ${formatMoney(total)}` : undefined,
            onPress: () => go('CarLogAdd', { visitId: v.id }),
          };
        })} />
      ) : null}
      <Group rows={[
        { title: 'Spec', sub: note || 'Add a note such as the oil grade', trail: 'Edit', onPress: () => setSpec(note ?? '') },
        bill(history[0]),
      ]} />
      {history[0] ? (
        <Pressable onPress={() => setDropping(history[0])} accessibilityRole="button" accessibilityLabel="Delete the latest visit" style={{ minHeight: 44, justifyContent: 'center' }}>
          <T size={15} lh={20} color="sub">Delete the latest visit</T>
        </Pressable>
      ) : null}
      <ConfirmSheet open={!!dropping} title="Delete this visit?" body="It leaves the history." confirmLabel="Delete" danger
        onConfirm={() => { if (dropping) onDelete(dropping); setDropping(null); }} onCancel={() => setDropping(null)} />
      <Sheet open={spec !== null} onClose={() => setSpec(null)} title={`${part} spec`}>
        <Card padH={16} padV={8}><Field value={spec ?? ''} onChangeText={setSpec} placeholder="For example 5W-30" accessibilityLabel={`Spec for ${part}`} style={{ minHeight: 44 }} /></Card>
        <Btn label="Save" onPress={() => {
          const t = (spec ?? '').trim();
          const { [part]: _old, ...rest } = vehicle.notes;
          useCar.getState().updateVehicle(vehicle.id, { notes: t ? { ...rest, [part]: t } : rest });
          setSpec(null);
        }} />
      </Sheet>
      <Sheet open={intervals === 'menu'} onClose={() => setIntervals(null)} title={`${part} intervals`}>
        <Group rows={[
          ...(iv.distance !== undefined || !iv.months ? [{ title: 'Distance', trail: iv.distance ? formatDistance(iv.distance, unit) : 'Add', onPress: () => setIntervals('dist') }] : []),
          { title: 'Months', trail: iv.months ? plural(iv.months, 'month') : 'Add', onPress: () => setIntervals('months') },
        ]} />
      </Sheet>
      <NumberSheet open={intervals === 'dist'} title="Change distance" value={iv.distance ?? 0} suffix={unit} onClose={() => setIntervals(null)} onSave={(n) => { setInterval({ distance: n }); setIntervals(null); }} />
      <NumberSheet open={intervals === 'months'} title="Change months" value={iv.months ?? 0} suffix="months" onClose={() => setIntervals(null)} onSave={(n) => { setInterval({ months: n }); setIntervals(null); }} />
      <ConfirmSheet open={off} title="Turn off reminder?" body={`Betterish will stop reminding you about ${part.toLowerCase()}.`} confirmLabel="Turn off" cancelLabel="Keep" onConfirm={() => { useCar.getState().setReminder(vehicle.id, part, false); setOff(false); }} onCancel={() => setOff(false)} />
    </Screen>
  );
}
