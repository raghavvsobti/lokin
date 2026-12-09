import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { JOBS, PARTS, SPEC, allStatus, lastJob, useCar, type Job } from '@/features/car/store';
import { fmtShort, fmtWhen, group, num, rupees, today, type ISODay } from '@/features/home/dates';
import { done, pickBill, tick, type FileRef } from '@/features/home/device';
import { DateSheet, InputTrail } from '@/features/home/form';
import { useHome } from '@/features/home/store';
import { back } from '@/lib/routes';
import { Chips, Group, Header, Labeled, NavBtn, Note, Screen, type RowSpec } from '@/ui';

/** Artboard: design/screens/CarLogAdd.dc.html */

const withFilter = (j: Job): Job[] => (j === 'Engine oil' ? ['Engine oil', 'Oil filter'] : [j]);

export default function CarLogAdd() {
  const { part } = useLocalSearchParams<{ part?: string }>();
  const car = useCar();
  const markDone = useHome((s) => s.markDone);

  const [picked, setPicked] = useState<Job[]>(() => {
    if (part && (JOBS as readonly string[]).includes(part)) return withFilter(part as Job);
    const top = allStatus(car).filter((s) => s.last).sort((a, b) => b.urgency - a.urgency)[0];
    return top ? withFilter(top.part) : [];
  });
  const [date, setDate] = useState<ISODay>(today());
  const [km, setKm] = useState(car.odo);
  const [paid, setPaid] = useState<number | null>(null);
  const [garage, setGarage] = useState<string | null>(null);
  const [bill, setBill] = useState<FileRef | undefined>();
  const [picking, setPicking] = useState(false);

  const lastPrice = (j: Job) => lastJob(car, j)?.job.price ?? 0;
  const suggested = picked.reduce((a, j) => a + lastPrice(j), 0);
  const total = paid ?? suggested;
  const lastGarage = picked.map((j) => lastJob(car, j)?.visit.garage).find(Boolean) ?? car.visits[0]?.garage ?? '';
  const where = garage ?? lastGarage;

  const kmPart = PARTS.find((p) => picked.includes(p) && SPEC[p].km);
  const nextRow: RowSpec[] = kmPart
    ? [{ title: kmPart === 'Engine oil' ? 'Next oil change' : `Next ${kmPart.toLowerCase()} change`, sub: 'Worked out for you', trail: `${group(km + (SPEC[kmPart].km ?? 0))} km` }]
    : [];

  const toggle = (j: Job) => {
    tick();
    setPicked((p) => (p.includes(j) ? p.filter((x) => x !== j) : [...p, j]));
  };

  const save = () => {
    if (!picked.length) return;
    // Split what was paid across the jobs, weighted by what each cost last time.
    const weights = picked.map((j) => lastPrice(j) || 1);
    const sum = weights.reduce((a, b) => a + b, 0);
    const prices = weights.map((w) => Math.round((total * w) / sum));
    prices[prices.length - 1] += total - prices.reduce((a, b) => a + b, 0);
    // Full service first, so the history reads 'Last: full service'.
    const rank = (j: Job) => (j === 'Full service' ? -1 : JOBS.indexOf(j));
    const jobs = picked.map((j, i) => ({ job: j, price: prices[i] })).sort((x, y) => rank(x.job) - rank(y.job));
    car.log({ date, km, garage: where.trim() || 'Garage', bill, jobs });
    if (picked.includes('Full service')) markDone('Car service', date);
    done();
    back('CarCheck');
  };

  return (
    <Screen gap={12}
      header={<Header title="Log car work" sub="Pick everything that was done" back={{ label: 'Cancel', to: 'CarCheck' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Labeled label={`Done ${date === today() ? 'today' : fmtShort(date)}. ${picked.length} picked`}>
        <Chips options={JOBS} values={picked} onToggle={toggle} />
      </Labeled>
      <Group rows={[
        { title: 'Date', trail: fmtWhen(date), onPress: () => setPicking(true) },
        { title: 'Odometer', trail: <InputTrail label="Odometer" value={km ? `${group(km)} km` : ''} onChangeText={(s) => setKm(num(s))} keyboardType="number-pad" /> },
        { title: 'Paid', trail: <InputTrail label="Paid" value={total ? rupees(total) : ''} onChangeText={(s) => setPaid(num(s))} keyboardType="number-pad" /> },
        { title: 'Garage', trail: <InputTrail label="Garage" value={where} onChangeText={setGarage} /> },
        { lead: 'doc', title: 'Bill', trail: bill ? 'Added' : 'Scan', onPress: async () => { const b = await pickBill(); if (b) setBill(b); } },
        ...nextRow,
      ]} />
      <Note>Prices and km fill in from last time. Change them if needed.</Note>
      <DateSheet open={picking} title="Date" value={date} onClose={() => setPicking(false)} onPick={setDate} />
    </Screen>
  );
}
