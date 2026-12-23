import '@/features/home/selectors';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CAR_BLUE, LOW } from '@/features/car/colors';
import { updateOdometer } from '@/features/car/actions';
import { allStatus, currentOdo, historyHead, visitTotal, type PartStatus } from '@/features/car/logic';
import { useCar, useVehicle, defaultUnit, type Vehicle } from '@/features/car/store';
import { NumberSheet } from '@/features/care/form';
import { shortDay } from '@/features/care/util';
import { convertDistance, formatDistance, formatMoney, type DistanceUnit } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { dayKey, useDayKey } from '@/lib/time';
import { useTheme, useHeroInk } from '@/theme';
import { Btn, Card, ConfirmSheet, Field, Group, Header, Hero, IconBtn, Nudge, Pills, refuse, Screen, Section, Sheet, T, toast, Track, type NudgeRef } from '@/ui';
import { rowMain, rowWrap } from '@/features/fx/rowfit';

/** Artboard: design/screens/CarCheck.dc.html */

function PartRow({ s, first, unit }: { s: PartStatus; first: boolean; unit: DistanceUnit }) {
  const { c } = useTheme();
  const label = s.last ? `${s.part}, ${s.left}${s.due ? ', due' : ''}` : `${s.part}, not logged yet`;
  return (
    <Pressable onPress={() => go('CarPart', { id: s.part })} accessibilityRole="link" accessibilityLabel={label}
      style={({ pressed }) => ({ minHeight: 44, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={rowWrap}>
        <View style={rowMain}>
          <T w={600} lh={22}>{s.part}</T>
          <T size={14} lh={19} color="sub">{s.last ? s.done : 'Not logged yet'}</T>
        </View>
        {s.last ? <T size={15} lh={20} w={s.due ? 600 : 400} color={s.due ? 'ink' : 'sub'} style={{ flexShrink: 1, textAlign: 'right' }}>{s.left}</T> : null}
      </View>
      {s.last ? <View style={{ marginTop: 8 }} accessible accessibilityRole="progressbar" accessibilityLabel={`${s.part} used`} accessibilityValue={{ min: 0, max: 100, now: s.pct }}><Track pct={s.pct} h={8} color={s.due ? LOW : c.tint} /></View> : null}
    </Pressable>
  );
}

function AddCar() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'Car' | 'Bike'>('Car');
  const [unit, setUnit] = useState<DistanceUnit>(defaultUnit());
  const [km, setKm] = useState('');
  const n = Number(km.replace(/[^\d]/g, ''));
  // Set when Save was tapped with something missing, so the missing part shows its red line.
  const [tried, setTried] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const kmBox = useRef<NudgeRef>(null);
  const save = () => {
    if (!name.trim() || !n) {
      setTried(true);
      refuse(!name.trim() && nameBox, !n && kmBox);
      return;
    }
    useCar.getState().addVehicle({ name, kind: kind === 'Bike' ? 'bike' : 'car', unit, odometer: n });
    haptic.success();
    setTried(false);
    setOpen(false);
  };
  return (
    <>
      <Hero bg={CAR_BLUE} pad={20}>
        <T size={30} lh={36} w={800} title em={-0.02}>Add your car</T>
        <T style={{ marginVertical: 8 }}>Tell Betterish the car and km. It works out what is due.</T>
        <Btn label="Add car" onPress={() => setOpen(true)} />
      </Hero>
      <Sheet open={open} onClose={() => { setOpen(false); setTried(false); }} title="Add your car">
        <Nudge ref={nameBox}><Card padH={16} padV={8}><Field value={name} onChangeText={setName} placeholder="Name or model" accessibilityLabel="Name or model" style={{ minHeight: 44 }} /></Card></Nudge>
        {tried && !name.trim() ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">Name your car.</T> : null}
        <Pills options={['Car', 'Bike'] as const} value={kind} onChange={setKind} />
        <Pills options={['km', 'mi'] as const} value={unit} onChange={setUnit} />
        <Nudge ref={kmBox}><Card padH={16} padV={8}><Field value={km} onChangeText={setKm} keyboardType="number-pad" placeholder={`Odometer in ${unit}`} accessibilityLabel={`Odometer in ${unit}`} style={{ minHeight: 44 }} /></Card></Nudge>
        {tried && !n ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">Add the odometer.</T> : null}
        <Btn label="Save" onPress={save} />
      </Sheet>
    </>
  );
}

function VehicleSheet({ v, open, onClose }: { v: Vehicle; open: boolean; onClose: () => void }) {
  const [name, setName] = useState(v.name);
  const [asking, setAsking] = useState(false);
  const [tried, setTried] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const { updateVehicle, removeVehicle } = useCar.getState();
  const readings = useCar((s) => s.readings);
  const setUnit = (u: DistanceUnit) => {
    if (u === v.unit) return;
    const conv = (n: number) => Math.round(convertDistance(n, v.unit, u));
    const intervals = Object.fromEntries(Object.entries(v.intervals).map(([k, i]) => [k, { ...i, ...(i.distance ? { distance: Math.round(conv(i.distance) / 500) * 500 } : {}) }])) as Vehicle['intervals'];
    const top = live(readings).filter((r) => r.vehicleId === v.id).sort((a, b) => (a.on < b.on ? 1 : -1))[0];
    updateVehicle(v.id, { unit: u, intervals });
    if (top) useCar.getState().replaceLatest(v.id, conv(top.value), top.on);
  };
  return (
    <Sheet open={open} onClose={onClose} title="Your car">
      <Nudge ref={nameBox}><Card padH={16} padV={8}><Field value={name} onChangeText={setName} accessibilityLabel="Name or model" style={{ minHeight: 44 }} /></Card></Nudge>
      {tried && !name.trim() ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">Name your car.</T> : null}
      <Pills options={['km', 'mi'] as const} value={v.unit} onChange={setUnit} />
      <T size={14} lh={19} color="sub">Changing the unit converts your odometer and intervals. 1 mi is 1.609 km.</T>
      <Btn label="Save" onPress={() => {
        if (!name.trim()) { setTried(true); refuse(nameBox); return; }
        updateVehicle(v.id, { name: name.trim() });
        setTried(false);
        onClose();
      }} />
      <Btn label="Delete this car" kind="s" onPress={() => setAsking(true)} />
      <ConfirmSheet open={asking} title={`Delete ${v.name}?`} body="Its service history goes too." confirmLabel="Delete" danger
        onConfirm={() => { setAsking(false); removeVehicle(v.id); onClose(); toast(`${v.name} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => useCar.getState().restoreVehicle(v.id) } }); }} onCancel={() => setAsking(false)} />
    </Sheet>
  );
}

export default function CarCheck() {
  const hi = useHeroInk();
  const today = useDayKey();
  const vehicle = useVehicle();
  const readings = useCar((s) => s.readings);
  const visits = useCar((s) => s.visits);
  const papers = useStat('home.carPapers') ?? [];
  const [editKm, setEditKm] = useState(false);
  const [details, setDetails] = useState(false);
  const [check, setCheck] = useState<{ value: number; why: 'lower' | 'jump' } | null>(null);

  if (!vehicle) {
    return (
      <Screen tab="stuff" gap={12} header={<Header title="Car check" sub="No car yet" back={{ label: 'Adulting', to: 'Home' }} />}>
        <AddCar />
      </Screen>
    );
  }

  const mine = live(readings).filter((r) => r.vehicleId === vehicle.id);
  const mineVisits = live(visits).filter((v) => v.vehicleId === vehicle.id);
  const odo = currentOdo(mine);
  const unit = vehicle.unit;
  const data = { vehicle, readings: mine, visits: mineVisits };
  const parts = allStatus(data, today);
  const list = [...parts.filter((p) => p.last && p.due), ...parts.filter((p) => p.last && !p.due), ...parts.filter((p) => !p.last)];
  const top = parts.filter((p) => p.last).sort((a, b) => b.urgency - a.urgency)[0];
  const head = historyHead(mineVisits);
  const total = head ? visitTotal(head.visit) : undefined;
  const maxJump = unit === 'km' ? 5000 : 3000;

  const submitKm = (value: number) => {
    if (value < odo) return setCheck({ value, why: 'lower' });
    if (value - odo > maxJump) return setCheck({ value, why: 'jump' });
    commit(value);
  };
  const commit = (value: number, replace = false) => {
    if (replace) useCar.getState().replaceLatest(vehicle.id, value, dayKey());
    else updateOdometer(vehicle.id, value);
    haptic.success();
    setCheck(null);
    setEditKm(false);
  };
  const pucLine = papers.length
    ? papers.filter((p) => p.kind === 'puc' || p.kind === 'insurance').map((p) => `${p.kind === 'puc' ? 'PUC' : 'Insurance'} ${shortDay(p.due, today)}`).join('. ')
    : '';

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title="Car check"
        sub={<Pressable onPress={() => setDetails(true)} accessibilityRole="button" accessibilityLabel={`${vehicle.name}, ${formatDistance(odo, unit)}. Open car details`} style={{ minHeight: 44, justifyContent: 'center' }}><T size={15} lh={20} color="sub">{`${vehicle.name}. ${formatDistance(odo, unit)}`}</T></Pressable>}
        back={{ label: 'Adulting', to: 'Home' }} right={<IconBtn icon="plus" label="Log car work" to="CarLogAdd" />} />}>
      <Hero bg={CAR_BLUE} pad={20}>
        <T size={15} lh={20}>Next up</T>
        <T size={30} lh={36} w={800} title em={-0.02} style={{ marginVertical: 2 }}>{!top ? 'Nothing logged yet' : top.due ? top.part : 'All caught up'}</T>
        <T style={{ marginBottom: 12 }}>{!top ? 'Log your first job and Betterish tracks the rest' : top.due ? top.dueLine : `Next: ${top.part}. ${top.dueLine}`}</T>
        {top ? <Track pct={top.pct} h={10} color={hi.ink} /> : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Log it" onPress={() => go('CarLogAdd', top?.due ? { part: top.part } : undefined)} style={{ flex: 1, paddingHorizontal: 16 }} />
          <Btn label="Update km" kind="s" onPress={() => setEditKm(true)} style={{ flex: 1 }} />
        </View>
      </Hero>
      <Section title="Parts" />
      <Card padH={16} padV={2}>
        {list.map((s, i) => <PartRow key={s.part} s={s} first={i === 0} unit={unit} />)}
      </Card>
      <Group rows={[
        { lead: 'doc', title: 'Service history', sub: head ? `Last: ${head.job.toLowerCase()}, ${shortDay(head.visit.date, today)}` : 'Nothing logged yet', trail: total ? formatMoney(total) : undefined, onPress: () => go('CarPart', { id: 'Full service' }) },
        { lead: 'lock', title: 'PUC and insurance', sub: pucLine || 'Add PUC and insurance dates', onPress: () => go('HomeAdd', { for: 'Car' }) },
      ]} />
      <NumberSheet open={editKm} title="Update km" value={odo} suffix={unit} onClose={() => setEditKm(false)} onSave={submitKm} />
      <Sheet open={!!check} onClose={() => setCheck(null)} title={check?.why === 'lower' ? `That is lower than ${formatDistance(odo, unit)}. Fix it?` : 'That is a big jump. Sure?'}>
        {check?.why === 'lower' ? <Btn label="Replace latest" onPress={() => commit(check.value, true)} /> : <Btn label="Yes, save it" onPress={() => check && commit(check.value)} />}
        <Btn label="Cancel" kind="s" onPress={() => setCheck(null)} />
      </Sheet>
      <VehicleSheet v={vehicle} open={details} onClose={() => setDetails(false)} />
    </Screen>
  );
}
