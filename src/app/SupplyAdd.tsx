import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { Gone, InputTrail, MoneyTrail, PickSheet, readMoney, useDiscard } from '@/features/care/form';
import { span } from '@/features/care/util';
import { addToList } from '@/features/supplies/actions';
import { DEFAULT_LASTS } from '@/features/supplies/logic';
import { KINDS, kindSeg, segKind, useSupplies, type Kind, type Seg } from '@/features/supplies/store';
import { localePrefs } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { live } from '@/lib/record';
import { back, go } from '@/lib/routes';
import { useDayKey, type Day } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, DateField, Group, Header, Labeled, NameCard, NavBtn, Note, Nudge, Pills, refuse, Screen, T, type NudgeRef } from '@/ui';

/** Artboard: design/screens/SupplyAdd.dc.html */

const WHEN = ['A date', 'Not bought yet', 'Have it, not sure when'] as const;
type When = (typeof WHEN)[number];
const LASTS = [7, 14, 21, 30, 45, 60, 90, 120, 180, 365].map((d) => ({ label: span(d), value: d }));
const LEVELS = [10, 25, 50].map((p) => ({ label: `${p}% left`, value: p }));

export default function SupplyAdd() {
  const { id, seg } = useLocalSearchParams<{ id?: string; seg?: string }>();
  const today = useDayKey();
  const old = useSupplies((st) => st.items.find((s) => s.id === id && s.deletedAt === null));
  const all = useSupplies((st) => st.items);
  const missing = !!id && !old;
  const currency = localePrefs().currency;

  const startKind: Kind = old?.kind ?? (seg ? segKind(seg as Seg) : 'Groceries');
  const [name, setName] = useState(old?.name ?? '');
  const [kind, setKind] = useState<Kind>(startKind);
  const [when, setWhen] = useState<When>('A date');
  const [date, setDate] = useState<Day>(today);
  const [paid, setPaid] = useState('');
  const [size, setSize] = useState('');
  const [store, setStore] = useState('');
  const [lasts, setLasts] = useState<number | null>(old?.lastsManual ? old.lastsDays : null);
  const [remindAt, setRemindAt] = useState(old?.remindAt ?? 25);
  const [sheet, setSheet] = useState<'lasts' | 'level' | null>(null);
  // What Save is missing and which block it belongs to, so the red line sits under that block.
  const [fault, setFault] = useState<{ at: 'name' | 'date' | 'paid'; text: string } | null>(null);
  const nameBox = useRef<NudgeRef>(null);
  const dateBox = useRef<NudgeRef>(null);
  const paidBox = useRef<NudgeRef>(null);
  const [warned, setWarned] = useState(false);

  const dirty = name !== (old?.name ?? '') || kind !== startKind || paid !== '' || size !== '' || store !== '' || lasts !== (old?.lastsManual ? old.lastsDays : null) || remindAt !== (old?.remindAt ?? 25) || when !== 'A date' || date !== today;
  const discard = useDiscard(dirty, 'Supplies');
  if (missing) return <Gone title="Edit item" line="This item is gone." back={{ label: 'Refill radar', to: 'Supplies' }} />;

  const shownLasts = lasts ?? old?.lastsDays ?? DEFAULT_LASTS[kind];
  const dup = live(all).find((s) => s.id !== old?.id && s.kind === kind && s.name.trim().toLowerCase() === name.trim().toLowerCase());

  const boxes = { name: nameBox, date: dateBox, paid: paidBox };
  const refuseAt = (at: 'name' | 'date' | 'paid', text: string) => { setFault({ at, text }); refuse(boxes[at]); };
  const line = (at: 'name' | 'date' | 'paid') => (fault?.at === at ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">{fault.text}{at === 'name' && dup && warned ? '. Save again to add it anyway.' : ''}</T> : null);

  const save = () => {
    const nm = name.trim();
    if (!nm) return refuseAt('name', 'Give it a name');
    if (date > today && when === 'A date') return refuseAt('date', 'That date has not happened yet');
    const money = readMoney(paid, currency);
    if (money.state === 'bad') return refuseAt('paid', 'That is not an amount');
    if (dup && !warned) { setWarned(true); return refuseAt('name', `You already track ${dup.name}`); }
    const { add, update, addPurchase } = useSupplies.getState();
    if (old) {
      update(old.id, { name: nm, kind, ...(lasts !== null ? { lastsDays: lasts, lastsManual: true } : {}), remindAt });
    } else {
      const nid = add({ name: nm, kind, ...(lasts !== null ? { lastsDays: lasts, lastsManual: true } : {}), remindAt, ...(when === 'Have it, not sure when' ? { stocked: true } : {}) });
      if (when === 'A date') addPurchase(nid, { date, price: money.state === 'ok' ? money.money : undefined, size: size.trim() || undefined, store: store.trim() || undefined });
      if (when === 'Not bought yet') addToList(nid);
    }
    haptic.success();
    back('Supplies');
  };

  return (
    <Screen gap={12}
      header={<Header title={old ? 'Edit item' : 'New item'} back={{ label: 'Cancel', to: 'Supplies' }} onBack={discard.onBack} right={<NavBtn label="Save" onPress={save} />} />}>
      <Nudge ref={nameBox}><NameCard label="Name" value={name} onChangeText={(t) => { setName(t); setFault((f) => (f?.at === 'name' ? null : f)); setWarned(false); }} bg={HERO.butter} placeholder="Kesar" /></Nudge>
      {line('name')}
      {dup && warned ? <T size={15} lh={20} w={600} onPress={() => go('SupplyItem', { id: dup.id })} accessibilityRole="link" style={{ minHeight: 44 }}>Open it</T> : null}
      <Labeled label="Kind">
        <Pills options={KINDS} value={kind} onChange={setKind} wrap />
        {kindSeg(kind) !== kind ? <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>{`Shows under ${kindSeg(kind)}`}</T> : null}
      </Labeled>
      {old ? null : (
        <>
          <Labeled label="Bought on"><Pills options={WHEN} value={when} onChange={setWhen} wrap /></Labeled>
          {when === 'A date' ? (
            <>
              <Nudge ref={dateBox}><DateField label="Date" value={date} onChange={(d) => { setDate(d); setFault((f) => (f?.at === 'date' ? null : f)); }} max={today} /></Nudge>
              {line('date')}
              <Nudge ref={paidBox}><Group rows={[
                { title: 'Paid', trail: <MoneyTrail label="Paid" value={paid} onChangeText={(v) => { setPaid(v); setFault((f) => (f?.at === 'paid' ? null : f)); }} currency={currency} /> },
                { title: 'Size', trail: <InputTrail label="Size" value={size} onChangeText={setSize} /> },
                { title: 'Buy from', trail: <InputTrail label="Buy from" value={store} onChangeText={setStore} /> },
              ]} /></Nudge>
              {line('paid')}
            </>
          ) : null}
        </>
      )}
      <Group rows={[
        { title: 'Lasts about', sub: lasts === null ? 'A guess' : undefined, trail: span(shownLasts), onPress: () => setSheet('lasts') },
        { lead: 'bell', title: 'Remind me when', trail: `${remindAt}% left`, onPress: () => setSheet('level') },
      ]} />
      <Note>Each time you buy, log it. Betterish learns how fast you use it.</Note>
      <PickSheet open={sheet === 'lasts'} title="Lasts about" options={LASTS} current={shownLasts} onClose={() => setSheet(null)} onPick={(d) => { setLasts(d); setSheet(null); }}
        custom={{ label: 'Or type your own', units: [{ label: 'days', factor: 1 }, { label: 'weeks', factor: 7 }, { label: 'months', factor: 30 }], min: 1, max: 1825, set: (n) => n }} />
      <PickSheet open={sheet === 'level'} title="Remind me when" options={LEVELS} current={remindAt} onClose={() => setSheet(null)} onPick={(p) => { setRemindAt(p); setSheet(null); }}
        custom={{ label: 'Or type a percent from 5 to 90', units: [{ label: '%', factor: 1 }], min: 5, max: 90, set: (n) => n }} />
      {discard.sheet}
      <View />
      <Btn label="Save item" onPress={() => void save()} />
    </Screen>
  );
}
