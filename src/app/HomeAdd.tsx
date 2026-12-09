import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { addMonths, fmtMonth, today, type ISODay } from '@/features/home/dates';
import { done, pickBill, type FileRef } from '@/features/home/device';
import { DateSheet, NameInput, cycle } from '@/features/home/form';
import { FOR, everyLine, useHome, type For } from '@/features/home/store';
import { back } from '@/lib/routes';
import { Group, Header, Labeled, NavBtn, Pills, Screen } from '@/ui';

/** Artboard: design/screens/HomeAdd.dc.html */

const REPEATS = [1, 2, 3, 4, 6, 12] as const;
const BEFORE = [7, 14, 30] as const;
const beforeLine = (d: number) => (d === 7 ? '1 week before' : d === 14 ? '2 weeks before' : '1 month before');

export default function HomeAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const old = useHome((s) => s.chores.find((c) => c.id === id));
  const saveChore = useHome((s) => s.save);

  const [name, setName] = useState(old?.name ?? '');
  const [kind, setKind] = useState<For>(old?.for ?? 'Home');
  const [every, setEvery] = useState<number>(old?.everyMonths ?? 4);
  const [last, setLast] = useState<ISODay>(old?.lastDone ?? today());
  const [before, setBefore] = useState<number>(old?.remindDays ?? 14);
  const [bill, setBill] = useState<FileRef | undefined>(old?.bill);
  const [picking, setPicking] = useState(false);

  const save = async () => {
    const nm = name.trim();
    if (!nm) return;
    await saveChore({ name: nm, for: kind, everyMonths: every, lastDone: last, remindDays: before, note: old?.note, bill }, old?.id);
    done();
    back('Home');
  };

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title="Adulting item" back={{ label: 'Cancel', to: 'Home' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <NameInput label="What needs doing" value={name} onChangeText={setName} placeholder="AC cleaning" />
      <Labeled label="For">
        <Pills options={FOR} value={kind} onChange={setKind} />
      </Labeled>
      <Group rows={[
        { title: 'Repeats', trail: everyLine(every), onPress: () => setEvery(cycle<number>(REPEATS, every)) },
        { title: 'Last done', trail: fmtMonth(last), onPress: () => setPicking(true) },
        { title: 'Next due', trail: fmtMonth(addMonths(last, every)) },
        { lead: 'bell', title: 'Remind me', trail: beforeLine(before), onPress: () => setBefore(cycle<number>(BEFORE, before)) },
        { lead: 'lock', title: 'Bill or warranty', trail: bill ? bill.name : 'From vault', to: 'Vault', onPress: async () => { const b = await pickBill(); if (b) setBill(b); } },
      ]} />
      <DateSheet open={picking} title="Last done" value={last} onClose={() => setPicking(false)} onPick={setLast} />
    </Screen>
  );
}
