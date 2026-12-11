import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { logVisit } from '@/features/car/actions';
import { currentOdo, lastJob, defaultIntervals, nextChangeAt } from '@/features/car/logic';
import { JOBS, PARTS, isPart, useCar, useVehicle, type Job, type VisitJob } from '@/features/car/store';
import { Gone, InputTrail, MoneyTrail, NameInput, readMoney, useDiscard } from '@/features/care/form';
import { failLine, useDraft } from '@/features/care/media';
import { fullDay } from '@/features/care/util';
import { formatDistance, formatMoney, localePrefs, type Money } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { pickFile, type MediaRef } from '@/lib/media';
import { live } from '@/lib/record';
import { back } from '@/lib/routes';
import { addMonths, dayKey, type Day } from '@/lib/time';
import { Btn, Chips, ConfirmSheet, DateField, Group, Header, Labeled, NavBtn, Note, Nudge, refuse, Screen, T, Toggles, toast, type NudgeRef } from '@/ui';

/** Artboard: design/screens/CarLogAdd.dc.html. `part` starts a new log, `visitId` edits one. */

/** A full service resets oil and filter too, unless the person unticks them. */
const withParts = (j: Job): Job[] => (j === 'Full service' ? ['Full service', 'Engine oil', 'Oil filter'] : [j]);

export default function CarLogAdd() {
  const { part, visitId } = useLocalSearchParams<{ part?: string; visitId?: string }>();
  const vehicle = useVehicle();
  const readings = useCar((s) => s.readings);
  const visits = useCar((s) => s.visits);
  const editing = visitId ? live(visits).find((v) => v.id === visitId) : undefined;
  const draft = useDraft();
  const today = dayKey();

  const mineReadings = live(readings).filter((r) => r.vehicleId === vehicle?.id);
  const odo = currentOdo(mineReadings);
  const mineVisits = live(visits).filter((v) => v.vehicleId === vehicle?.id);
  const currency = mineVisits.find((v) => v.total)?.total?.currency ?? localePrefs().currency;

  const [picked, setPicked] = useState<Job[]>(() => {
    if (editing) return editing.jobs.map((j) => j.job);
    if (part && (JOBS as readonly string[]).includes(part)) return withParts(part as Job);
    return [];
  });
  const [date, setDate] = useState<Day>(editing?.date ?? today);
  const [month, setMonth] = useState(!!editing?.approx);
  const [km, setKm] = useState(String(editing?.odometer ?? (odo || '')));
  const [paid, setPaid] = useState(editing?.total ? formatMoney(editing.total) : '');
  const [garage, setGarage] = useState(editing?.garage ?? '');
  const [bill, setBill] = useState<MediaRef | undefined>(editing?.bill);
  const [other, setOther] = useState(editing?.jobs.find((j) => j.job === 'Other')?.label ?? '');
  // Set when Save was tapped with something missing, so the missing part shows its red line.
  const [tried, setTried] = useState(false);
  const jobsBox = useRef<NudgeRef>(null);
  const otherBox = useRef<NudgeRef>(null);
  const dateBox = useRef<NudgeRef>(null);
  const rowsBox = useRef<NudgeRef>(null);
  const [ask, setAsk] = useState<null | 'filter' | 'delete' | 'km'>(null);

  const dirty = !editing ? picked.length > 0 || !!garage || !!paid || !!bill : true;
  const discard = useDiscard(dirty && !editing, 'CarCheck');

  if (!vehicle || (visitId && !editing)) return <Gone title="Log car work" line="This visit is gone." back={{ label: 'Car check', to: 'CarCheck' }} />;

  const unit = vehicle.unit;
  const kmN = Number(km.replace(/[^\d]/g, ''));
  const money = readMoney(paid, currency);
  const lastVisitKm = mineVisits.filter((v) => v.id !== editing?.id).reduce((m, v) => Math.max(m, v.odometer), 0);
  const kmWarn = kmN && kmN < lastVisitKm && !editing ? `Lower than your last visit (${formatDistance(lastVisitKm, unit)}).` : '';
  const bigJump = !!odo && kmN - odo > (unit === 'km' ? 5000 : 3000) && !editing;
  const kmAsk = kmWarn ? `${kmWarn} Save it anyway?` : bigJump ? `That is a big jump from ${formatDistance(odo, unit)}. Sure?` : '';
  const future = date > today;
  const fullPicked = picked.includes('Full service');
  const offerFilter = picked.includes('Engine oil') && !picked.includes('Oil filter');
  const oilPart = PARTS.find((p) => picked.includes(p) && vehicle.intervals[p]?.distance) ;
  const intervals = vehicle.intervals ?? defaultIntervals(unit);
  const nextAt = oilPart ? nextChangeAt(kmN, intervals[oilPart]) : null;
  const next = nextAt ? formatDistance(nextAt, unit) : '';
  const lastPrice = (j: Job): Money | undefined => lastJob(mineVisits, j)?.job.price;

  const toggle = (j: Job) => {
    haptic.select();
    setPicked((p) => (p.includes(j) ? p.filter((x) => x !== j) : [...p, ...withParts(j).filter((x) => !p.includes(x))]));
  };
  const attach = async () => {
    const r = await pickFile({ feature: 'car', draftId: draft.draftId, types: ['application/pdf', 'image/*'] });
    if (r.ok) setBill(r.value);
    else { const l = failLine(r.reason, 'file'); if (l) toast(l); }
  };

  const save = async (sure = false) => {
    setTried(true);
    const noOther = picked.includes('Other') && !other.trim();
    if (!picked.length || !kmN || future || money.state === 'bad' || noOther) {
      refuse(!picked.length && jobsBox, noOther && otherBox, future && dateBox, (!kmN || money.state === 'bad') && rowsBox);
      return;
    }
    if (kmAsk && !sure) return setAsk('km');
    setAsk(null);
    const jobs: VisitJob[] = picked
      .slice().sort((a, b) => (a === 'Full service' ? -1 : b === 'Full service' ? 1 : JOBS.indexOf(a) - JOBS.indexOf(b)))
      .map((job) => ({ job, ...(job === 'Other' ? { label: other.trim() } : {}), ...(editing?.jobs.find((j) => j.job === job)?.price ? { price: editing.jobs.find((j) => j.job === job)!.price } : {}) }));
    const [kept] = bill ? await draft.commit([bill]) : [undefined];
    const input = { vehicleId: vehicle.id, date: month ? (`${date.slice(0, 7)}-01` as Day) : date, ...(month ? { approx: true } : {}), odometer: kmN, ...(garage.trim() ? { garage: garage.trim() } : {}), ...(money.state === 'ok' ? { total: money.money } : {}), jobs, ...(kept ? { bill: kept } : {}) };
    if (editing) useCar.getState().updateVisit(editing.id, { ...input, approx: month ? true : undefined, garage: input.garage, total: input.total, bill: kept });
    else logVisit(input);
    haptic.success();
    back('CarCheck');
  };

  const onDelete = () => {
    if (!editing) return;
    useCar.getState().removeVisit(editing.id);
    setAsk(null);
    back('CarCheck');
    toast('Visit deleted', { ms: 6000, action: { label: 'Undo', onPress: () => useCar.getState().restoreVisit(editing.id) } });
  };

  const pickedLine = `${editing ? 'Done' : 'Done'} ${date === today ? 'today' : fullDay(date, 'short')}. ${picked.length} picked`;

  return (
    <Screen gap={12}
      header={<Header title={editing ? 'Edit car work' : 'Log car work'} sub="Pick everything that was done" back={{ label: 'Cancel', to: 'CarCheck' }} onBack={discard.onBack}
        right={<NavBtn label="Save" onPress={() => void save()} />} />}>
      <Nudge ref={jobsBox}><Labeled label={pickedLine}>
        <Chips options={JOBS} values={picked} onToggle={toggle} />
      </Labeled></Nudge>
      {tried && !picked.length ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">Pick at least one job</T> : null}
      {picked.includes('Other') ? <Nudge ref={otherBox}><NameInput label="What was done" value={other} onChangeText={setOther} size={17} lh={22} placeholder="Name the job" error={tried && !other.trim() ? 'Name the job' : undefined} /></Nudge> : null}
      {offerFilter ? <Chips options={['Add oil filter too'] as const} values={[]} onToggle={() => setPicked((p) => [...p, 'Oil filter'])} /> : null}
      {fullPicked && !picked.includes('Engine oil') ? <Chips options={['Reset oil and filter too?'] as const} values={[]} onToggle={() => setPicked((p) => [...p, 'Engine oil', 'Oil filter'])} /> : null}
      <Nudge ref={dateBox}><DateField label="Date" value={date} onChange={setDate} max={today} /></Nudge>
      {future ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">That date has not happened yet</T> : null}
      <Toggles rows={[{ title: 'Only the month', on: month, onChange: setMonth }]} minH={52} />
      <Nudge ref={rowsBox}><Group rows={[
        { title: 'Odometer', trail: <InputTrail label="Odometer" value={km} onChangeText={setKm} keyboardType="number-pad" placeholder={unit} /> },
        { title: 'Paid', trail: <MoneyTrail label="Paid" value={paid} onChangeText={setPaid} currency={currency} placeholder={picked.length ? picked.map(lastPrice).find(Boolean) ? formatMoney(picked.map(lastPrice).find(Boolean) as Money) : 'Add' : 'Add'} /> },
        { title: 'Garage', trail: <InputTrail label="Garage" value={garage} onChangeText={setGarage} placeholder="Add" /> },
        { lead: 'doc', title: 'Bill', trail: bill ? bill.name ?? 'Added' : 'Add bill', onPress: attach },
        ...(next ? [{ title: oilPart === 'Engine oil' ? 'Next oil change' : `Next ${oilPart?.toLowerCase()} change`, sub: 'Worked out for you', trail: next }] : []),
      ]} /></Nudge>
      {kmWarn ? <T size={14} lh={19} color="danger">{kmWarn}</T> : null}
      {tried && !kmN ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">Add the odometer</T> : null}
      {tried && money.state === 'bad' ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">That amount does not look right</T> : null}
      <Note>Add the total paid. Leave it empty if you do not know.</Note>
      {editing ? <NavBtn label="Delete this visit" onPress={() => setAsk('delete')} /> : null}
      <ConfirmSheet open={ask === 'km'} title={kmAsk} confirmLabel="Save anyway" cancelLabel="Fix it" onConfirm={() => void save(true)} onCancel={() => setAsk(null)} />
      <ConfirmSheet open={ask === 'delete'} title="Delete this visit?" body="It leaves the history." confirmLabel="Delete" danger onConfirm={onDelete} onCancel={() => setAsk(null)} />
      {discard.sheet}
      <Btn label="Save job" onPress={() => void save()} />
    </Screen>
  );
}
