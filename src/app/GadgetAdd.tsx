import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { GadgetTile } from '@/features/gadgets/art';
import { GADGET_TYPES, useGadgets, type GadgetType } from '@/features/gadgets/store';
import { addMonths, addYears, fmtFull, fmtMonthYear, group, num, today, type ISODay } from '@/features/home/dates';
import { cancel, done, pickBill, pickPhoto, scheduleOn, type FileRef } from '@/features/home/device';
import { DateSheet, InputTrail, NameInput } from '@/features/home/form';
import { back } from '@/lib/routes';
import { AddTile, Group, Header, Labeled, NavBtn, Pills, Screen } from '@/ui';

/** Artboard: design/screens/GadgetAdd.dc.html */

export default function GadgetAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const old = useGadgets((s) => s.items.find((g) => g.id === id));
  const add = useGadgets((s) => s.add);
  const update = useGadgets((s) => s.update);

  const [name, setName] = useState(old?.name ?? '');
  const [type, setType] = useState<GadgetType>(old?.type ?? 'Laptop');
  const [photos, setPhotos] = useState<string[]>(old?.photos ?? []);
  const [bill, setBill] = useState<FileRef | undefined>(old?.bill);
  const [boughtOn, setBoughtOn] = useState<ISODay>(old?.boughtOn ?? today());
  const [price, setPrice] = useState(old?.price ?? 0);
  const [store, setStore] = useState(old?.store ?? '');
  const [model, setModel] = useState(old?.model ?? '');
  const [warranty, setWarranty] = useState<ISODay | undefined>(old?.warrantyUntil ?? addYears(today(), 1));
  const [serial, setSerial] = useState(old?.serial ?? '');
  const [sheet, setSheet] = useState<'bought' | 'warranty' | null>(null);

  const save = async () => {
    const nm = name.trim() || type;
    const p = { name: nm, type, photos, bill, boughtOn, price, store: store.trim(), model: model.trim(), serial: serial.trim(), warrantyUntil: warranty };
    if (old) {
      let remindId = old.remindId;
      if (old.warrantyRemind && warranty !== old.warrantyUntil) {
        await cancel(old.remindId);
        remindId = warranty ? await scheduleOn('refill', `${nm} warranty ends soon`, `Ends ${fmtFull(warranty)}. Get anything fixed before then.`, addMonths(warranty, -1), 'GadgetItem') : null;
      }
      update(old.id, { ...p, remindId });
      done();
      back('Gadgets');
    } else {
      const remindId = warranty ? await scheduleOn('refill', `${nm} warranty ends soon`, `Ends ${fmtFull(warranty)}. Get anything fixed before then.`, addMonths(warranty, -1), 'GadgetItem') : null;
      const nid = add({ ...p, warrantyRemind: !!warranty, remindId, services: [] });
      done();
      router.replace({ pathname: '/GadgetItem', params: { id: nid } } as never);
    }
  };

  return (
    <Screen gap={12}
      header={<Header title={old ? 'Edit gadget' : 'New gadget'} back={{ label: 'Cancel', to: 'Gadgets' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}><GadgetTile type={type} photo={photos[0]} h={96} art={80} radius={16} /></View>
        <AddTile label="Add photo" onPress={async () => { const u = await pickPhoto(); if (u) setPhotos((x) => [...x, u]); }} />
        <AddTile label={bill ? 'Bill added' : 'Scan bill'} icon="doc" onPress={async () => { const b = await pickBill(); if (b) setBill(b); }} />
      </View>
      <NameInput label="Name" value={name} onChangeText={setName} size={22} lh={32} placeholder={type} />
      <Labeled label="Type">
        <Pills options={GADGET_TYPES} value={type} onChange={setType} />
      </Labeled>
      <Group rows={[
        { title: 'Got it on', trail: fmtFull(boughtOn), onPress: () => setSheet('bought') },
        { title: 'Paid', trail: <InputTrail label="Paid" value={price ? `₹${group(price)}` : ''} onChangeText={(s) => setPrice(num(s))} keyboardType="number-pad" /> },
        { title: 'Bought from', trail: <InputTrail label="Bought from" value={store} onChangeText={setStore} /> },
        { title: 'Model', trail: <InputTrail label="Model" value={model} onChangeText={setModel} /> },
        { title: 'Warranty until', trail: warranty ? fmtMonthYear(warranty) : 'Add', onPress: () => setSheet('warranty') },
        { title: 'Serial number', trail: <InputTrail label="Serial number" value={serial} onChangeText={setSerial} /> },
      ]} />
      <DateSheet open={sheet === 'bought'} title="Got it on" value={boughtOn} onClose={() => setSheet(null)} onPick={setBoughtOn} />
      <DateSheet open={sheet === 'warranty'} title="Warranty until" monthOnly value={warranty ?? addYears(boughtOn, 1)} onClose={() => setSheet(null)} onPick={setWarranty} />
    </Screen>
  );
}
