import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { fmtDayMonth, group, num, span, today, type ISODay } from '@/features/home/dates';
import { cancel, done } from '@/features/home/device';
import { DateSheet, InputTrail, cycle } from '@/features/home/form';
import { KINDS, kindSeg, scheduleLow, useSupplies, type Kind, type Seg } from '@/features/supplies/store';
import { back } from '@/lib/routes';
import { HERO } from '@/theme';
import { Group, Header, Labeled, NameCard, NavBtn, Note, Pills, Screen } from '@/ui';

/** Artboard: design/screens/SupplyAdd.dc.html */

const LASTS = [7, 14, 21, 30, 45, 60, 90, 120, 180, 365] as const;
const LEVELS = [10, 25, 50] as const;
const segKind: Record<Seg, Kind> = { Groceries: 'Other', 'Smell good': 'Perfume', 'Pooja kit': 'Pooja' };

export default function SupplyAdd() {
  const { id, seg } = useLocalSearchParams<{ id?: string; seg?: Seg }>();
  const old = useSupplies((st) => st.items.find((s) => s.id === id));
  const { add, update, logBuy } = useSupplies.getState();
  const last = old?.buys[0];

  const [name, setName] = useState(old?.name ?? '');
  const [kind, setKind] = useState<Kind>(old?.kind ?? (seg ? segKind[seg] : 'Pooja'));
  const [date, setDate] = useState<ISODay>(last?.date ?? today());
  const [price, setPrice] = useState(last?.price ?? 0);
  const [size, setSize] = useState(last?.size ?? '');
  const [lasts, setLasts] = useState<number>(old?.lastsDays ?? 90);
  const [store, setStore] = useState(last?.store ?? '');
  const [remindAt, setRemindAt] = useState<number>(old?.remindAt ?? 25);
  const [picking, setPicking] = useState(false);

  const save = async () => {
    const nm = name.trim();
    if (!nm) return;
    const buy = { date, price, size: size.trim(), store: store.trim() };
    if (old) {
      update(old.id, { name: nm, kind, seg: kindSeg(kind), lastsDays: lasts, remindAt });
      if (last && date !== last.date) {
        logBuy(old.id, buy);
      } else {
        update(old.id, { buys: last ? [{ ...last, ...buy }, ...old.buys.slice(1)] : [{ ...buy, id: 'b1' }] });
        await cancel(old.autoId);
        const s = useSupplies.getState().items.find((x) => x.id === old.id);
        if (s) update(old.id, { autoId: await scheduleLow(s) });
      }
    } else {
      const nid = add({ name: nm, kind, seg: kindSeg(kind), buys: [{ ...buy, id: `${Date.now()}` }], lastsDays: lasts, remindAt });
      const s = useSupplies.getState().items.find((x) => x.id === nid);
      if (s) update(nid, { autoId: await scheduleLow(s) });
    }
    done();
    back('Supplies');
  };

  return (
    <Screen gap={12}
      header={<Header title={old ? 'Edit item' : 'New item'} back={{ label: 'Cancel', to: 'Supplies' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <NameCard label="Name" value={name} onChangeText={setName} bg={HERO.yellow} placeholder="Kesar" />
      <Labeled label="Kind">
        <Pills options={KINDS} value={kind} onChange={setKind} />
      </Labeled>
      <Group rows={[
        { title: 'Bought on', trail: fmtDayMonth(date), onPress: () => setPicking(true) },
        { title: 'Paid', trail: <InputTrail label="Paid" value={price ? `₹${group(price)}` : ''} onChangeText={(s) => setPrice(num(s))} keyboardType="number-pad" /> },
        { title: 'Size', trail: <InputTrail label="Size" value={size} onChangeText={setSize} /> },
        { title: 'Lasts about', trail: span(lasts), onPress: () => setLasts(cycle<number>(LASTS, lasts)) },
        { title: 'Buy from', trail: <InputTrail label="Buy from" value={store} onChangeText={setStore} /> },
        { lead: 'bell', title: 'Remind me when', trail: `${remindAt}% left`, onPress: () => setRemindAt(cycle<number>(LEVELS, remindAt)) },
      ]} />
      <Note>Each time you buy, log it. lokin learns how fast you use it.</Note>
      <DateSheet open={picking} title="Bought on" value={date} onClose={() => setPicking(false)} onPick={setDate} />
    </Screen>
  );
}
