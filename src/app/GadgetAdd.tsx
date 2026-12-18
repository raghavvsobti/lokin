import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Gone, MoneyTrail, NameInput, readMoney, InputTrail, useDiscard } from '@/features/care/form';
import { failLine, useDraft } from '@/features/care/media';
import { explainGate, pingGate } from '@/features/care/pings';
import { GadgetTile } from '@/features/gadgets/art';
import { fullDay } from '@/features/care/util';
import { plusYear } from '@/features/gadgets/logic';
import { GADGET_TYPES, warrantyPingDay, useGadgets, type GadgetType } from '@/features/gadgets/store';
import { formatMoney, localePrefs } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { pickFile, pickPhotos, type MediaRef } from '@/lib/media';
import { diffDays, useDayKey, type Day } from '@/lib/time';
import { AddTile, Btn, DateField, Group, Header, Labeled, NavBtn, Nudge, Pills, refuse, Screen, T, toast, type NudgeRef } from '@/ui';
import { refUri } from '@/features/care/media';
import { useSharedPhotos } from '@/features/share/useShared';

/** Artboard: design/screens/GadgetAdd.dc.html */

export default function GadgetAdd() {
  const { id, shared } = useLocalSearchParams<{ id?: string; shared?: string }>();
  const today = useDayKey();
  const old = useGadgets((s) => s.items.find((g) => g.id === id && g.deletedAt === null));
  const draft = useDraft();
  const missing = !!id && !old;
  const currency = old?.price?.currency ?? localePrefs().currency;

  const initial = {
    name: old?.name ?? '', type: old?.type ?? ('Laptop' as GadgetType), boughtOn: old?.boughtOn ?? today, warranty: old?.warrantyUntil ?? null,
    paid: old?.price ? formatMoney(old.price) : '', store: old?.store ?? '', model: old?.model ?? '', serial: old?.serial ?? '',
  };
  const [name, setName] = useState(initial.name);
  const [type, setType] = useState<GadgetType>(initial.type);
  const [photos, setPhotos] = useState<MediaRef[]>(old?.photos ?? []);
  useSharedPhotos(shared, { feature: 'gadgets', draftId: draft.draftId }, (refs) => setPhotos((x) => [...x, ...refs]));
  const [bill, setBill] = useState<MediaRef | undefined>(old?.bill);
  const [boughtOn, setBoughtOn] = useState<Day>(initial.boughtOn);
  const [paid, setPaid] = useState(initial.paid);
  const [store, setStore] = useState(initial.store);
  const [model, setModel] = useState(initial.model);
  const [warranty, setWarranty] = useState<Day | null>(initial.warranty);
  const [serial, setSerial] = useState(initial.serial);
  const [saving, setSaving] = useState(false);
  const boughtBox = useRef<NudgeRef>(null);
  const paidBox = useRef<NudgeRef>(null);
  const warrantyBox = useRef<NudgeRef>(null);

  const dirty = name !== initial.name || type !== initial.type || boughtOn !== initial.boughtOn || warranty !== initial.warranty || paid !== initial.paid
    || store !== initial.store || model !== initial.model || serial !== initial.serial || photos.length !== (old?.photos.length ?? 0) || bill?.id !== old?.bill?.id;
  const discard = useDiscard(dirty, 'Gadgets');

  if (missing) return <Gone title="Edit gadget" line="This gadget is gone." back={{ label: 'Tech flex', to: 'Gadgets' }} />;

  const money = readMoney(paid, currency);
  const errors = {
    bought: boughtOn > today ? 'That date has not happened yet' : '',
    warranty: warranty && warranty < boughtOn ? 'Warranty ends before you bought it' : '',
    paid: money.state === 'bad' ? 'That is not an amount' : '',
  };
  const blocked = Object.values(errors).some(Boolean);

  const addPhoto = async () => {
    const r = await pickPhotos({ feature: 'gadgets', draftId: draft.draftId });
    if (r.ok) setPhotos((x) => [...x, ...r.value]);
    else if (failLine(r.reason)) toast(failLine(r.reason) as string);
  };
  const addBill = async () => {
    const r = await pickFile({ feature: 'gadgets', draftId: draft.draftId, types: ['application/pdf', 'image/*'] });
    if (r.ok) setBill(r.value);
    else if (failLine(r.reason, 'file')) toast(failLine(r.reason, 'file') as string);
  };

  const save = async () => {
    if (saving) return;
    // The red lines under the date, price and warranty are always up while they are wrong. Save buzzes and shakes them.
    if (blocked) { refuse(!!errors.bought && boughtBox, !!errors.paid && paidBox, !!errors.warranty && warrantyBox); return; }
    setSaving(true);
    const kept = await draft.commit([...photos, ...(bill ? [bill] : [])]);
    const files = { photos: kept.slice(0, photos.length), bill: bill ? kept[photos.length] : undefined };
    const title = name.trim() || type;
    const p = {
      name: title, type, photos: files.photos, bill: files.bill, boughtOn,
      price: money.state === 'ok' ? money.money : undefined, store: store.trim() || undefined, model: model.trim() || undefined, serial: serial.trim() || undefined,
      warrantyUntil: warranty ?? undefined,
    };
    const live = warranty ? warrantyPingDay(warranty) : null;
    // A new warranty reminds by default only when a month before is still ahead (R6).
    const wasOn = old && old.warrantyUntil ? old.warrantyRemind : !!warranty && diffDays(today, warranty) > 35;
    let remind = !!live && wasOn;
    if (remind && (!old || warranty !== old.warrantyUntil || !old.remindDay)) {
      remind = explainGate(await pingGate('gadget'), 'gadget');
    }
    const next = { ...p, warrantyRemind: remind, remindDay: remind ? (old && old.warrantyUntil === warranty && old.remindDay ? old.remindDay : live ?? undefined) : undefined };
    haptic.success();
    if (old) {
      useGadgets.getState().update(old.id, next);
      discard.leave();
    } else {
      const nid = useGadgets.getState().add({ ...next });
      router.replace({ pathname: '/GadgetItem', params: { id: nid } } as never);
    }
  };

  return (
    <Screen gap={12}
      header={<Header title={old ? 'Edit gadget' : 'New gadget'} back={{ label: 'Cancel', to: 'Gadgets' }} onBack={discard.onBack} right={<NavBtn label="Save" onPress={() => void save()} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}><GadgetTile type={type} photo={photos[0] ? refUri(photos[0]) : undefined} h={96} art={80} radius={16} /></View>
        <AddTile label="Add photo" onPress={() => void addPhoto()} />
        <AddTile label={bill ? 'Bill added' : 'Add bill'} icon="doc" onPress={() => void addBill()} />
      </View>
      <NameInput label="Name" value={name} onChangeText={setName} size={22} lh={32} placeholder={type} />
      <Labeled label="Type">
        <Pills wrap options={GADGET_TYPES} value={type} onChange={setType} />
      </Labeled>
      <Nudge ref={boughtBox}><DateField label="Got it on" value={boughtOn} onChange={setBoughtOn} max={today} /></Nudge>
      {errors.bought ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{errors.bought}</T> : null}
      <Nudge ref={paidBox}><Group rows={[
        { title: 'Paid', trail: <MoneyTrail label="Paid" value={paid} onChangeText={setPaid} currency={currency} /> },
        { title: 'Bought from', trail: <InputTrail label="Bought from" value={store} onChangeText={setStore} /> },
        { title: 'Model', trail: <InputTrail label="Model" value={model} onChangeText={setModel} /> },
        { title: 'Serial number', trail: <InputTrail label="Serial number" value={serial} onChangeText={setSerial} /> },
      ]} /></Nudge>
      {errors.paid ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{errors.paid}</T> : null}
      <Nudge ref={warrantyBox}><DateField label="Warranty until" value={warranty} onChange={setWarranty} onClear={() => setWarranty(null)} min={boughtOn} placeholder="Add" /></Nudge>
      {warranty ? <T size={14} lh={19} color="sub">{`Ends ${fullDay(warranty, 'long')}`}</T> : null}
      {warranty === null ? <Btn label="Add 1 year warranty" kind="s" onPress={() => setWarranty(plusYear(boughtOn))} /> : null}
      {errors.warranty ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{errors.warranty}</T> : null}
      {discard.sheet}
      <Btn label="Save gadget" onPress={() => void save()} />
    </Screen>
  );
}
