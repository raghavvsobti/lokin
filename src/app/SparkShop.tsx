import '@/features';
import { useState } from 'react';
import { View } from 'react-native';

import { useGrindLook, type DoneMark, type Traveler } from '@/features/habits/look';
import { buy, whyNot } from '@/features/spark/actions';
import { boughtLine, confirmLine, FREEZE_CAP, helpers, ITEMS, looks, NO_LOOKS, type Item, type Slot } from '@/features/spark/items';
import { isSeasonOn } from '@/features/spark/seasons';
import { ShopArt } from '@/features/spark/ShopArt';
import { useSparkStore } from '@/features/spark/store';
import { count, formatDay } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { addDays, useDayKey } from '@/lib/time';
import { Btn, Card, ConfirmSheet, Header, Note, Pills, Screen, Section, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/SparkShop.dc.html */

/** The looks, by the part of the app they change. */
const SHELVES: readonly [string, readonly Slot[]][] = [['For the road', ['traveler', 'mark', 'sky']], ['Themes', ['theme']], ['Sounds and confetti', ['sound', 'confetti']]];
/** What the road goes back to when a bought ride or mark comes off. */
const PLAIN = { traveler: 'car', mark: 'flame' } as const;

/** The words on a shop button and whether it can be pressed. */
function stateOf(item: Item, owned: readonly string[], boughtFreezes: number, boostDay: string | null, today: string): { label: string; off: boolean; sub?: string } {
  if (item.kind === 'unlock') return owned.includes(item.id) ? { label: 'Owned', off: true } : { label: 'Buy', off: false };
  if (item.kind === 'freeze') {
    if (boughtFreezes >= FREEZE_CAP) return { label: `${boughtFreezes} in hand`, off: true };
    return { label: 'Buy', off: false, sub: boughtFreezes > 0 ? `${boughtFreezes} in hand` : undefined };
  }
  if (item.kind === 'boost') return boostDay !== null && boostDay >= today ? { label: 'Lined up', off: true } : { label: 'Buy', off: false };
  if (item.kind === 'rest') return { label: 'Plan a day', off: false };
  return { label: 'Buy', off: false };
}

export default function SparkShop() {
  const s = useStat('spark.summary');
  const owned = useStat('spark.owned') ?? NO_LOOKS;
  const boostDay = useSparkStore((x) => x.boostDay);
  const worn = {
    sky: useGrindLook((x) => x.sky ?? null), sound: useGrindLook((x) => x.sound ?? null),
    confetti: useGrindLook((x) => x.confetti ?? null), theme: useGrindLook((x) => x.theme ?? null),
    traveler: useGrindLook((x) => x.traveler) as string | null, mark: useGrindLook((x) => x.mark) as string | null,
  };
  const today = useDayKey();
  const [pending, setPending] = useState<Item | null>(null);
  const [restOpen, setRestOpen] = useState(false);
  const [restDay, setRestDay] = useState('');

  if (!s) return <Screen tab="today" header={<Header title="Spark shop" back={{ label: 'Spark', to: 'Spark' }} />}><T color="sub">The shop is getting ready.</T></Screen>;

  const ask = (item: Item) => {
    if (item.kind === 'rest') { setRestOpen(true); return; }
    const why = whyNot(item.id);
    if (why) toast(why);
    else setPending(item);
  };
  const confirm = () => {
    const item = pending;
    setPending(null);
    if (!item) return;
    const r = buy(item.id);
    toast(r.ok ? (r.got ? `${boughtLine(item)} You got ${r.got.name}.` : boughtLine(item)) : r.reason);
  };
  const planDay = () => {
    const rest = ITEMS.find((i) => i.kind === 'rest')!;
    const r = buy(rest.id, restDay);
    setRestOpen(false);
    toast(r.ok ? boughtLine(rest) : r.reason);
  };
  const wear = (item: Item) => {
    const slot = item.slot!;
    const on = worn[slot] === item.id;
    const look = useGrindLook.getState();
    if (slot === 'traveler') look.setTraveler(on ? PLAIN.traveler : item.id as Traveler);
    else if (slot === 'mark') look.setMark(on ? PLAIN.mark : item.id as DoneMark);
    else look.wear(slot, on ? null : item.id);
    toast(on ? `${item.name} is off.` : `${item.name} is on.`);
  };

  // A seasonal look is shown only while its season is on, or once you own it.
  const seasonal = ITEMS.filter((i) => i.season && (isSeasonOn(i.season, today) || owned.includes(i.id)));
  const rest = ITEMS.find((i) => i.kind === 'rest')!;
  const dayOptions = Array.from({ length: 14 }, (_, i) => addDays(today, i + 1));
  const dayLabels = dayOptions.map((d) => formatDay(d, 'long'));

  const row = (item: Item) => {
    const st = stateOf(item, owned, s.boughtFreezes, boostDay, today);
    const isOwned = item.kind === 'unlock' && owned.includes(item.id);
    const canWear = isOwned && !!item.slot;
    const wearing = canWear && worn[item.slot!] === item.id;
    return (
      <Card key={item.id} style={{ gap: 12 }} accessibilityLabel={`${item.name}. ${item.line} ${count(item.cost)} Spark.`}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <ShopArt id={item.id} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w={700}>{item.name}</T>
            <T size={14} lh={19} color="sub">{item.line}</T>
            <T size={15} lh={20} w={700} color="tint">{`${count(item.cost)} Spark`}</T>
            {st.sub ? <T size={14} lh={19} color="sub">{st.sub}</T> : null}
          </View>
        </View>
        {canWear ? <Btn kind="s" label={wearing ? 'Wearing' : 'Wear'} onPress={() => wear(item)} />
          : <Btn kind={st.off ? 's' : 'p'} label={st.label} disabled={st.off} onPress={() => ask(item)} />}
      </Card>
    );
  };

  return (
    <Screen tab="today" gap={12} header={<Header title="Spark shop" sub={`${count(s.balance)} Spark to spend`} back={{ label: 'Spark', to: 'Spark' }} />}>
      <Section title="Helpers" />
      <Note>Helpers protect your streak and your days.</Note>
      {helpers().map(row)}

      <Section title="Looks" />
      <Note>Looks are for fun and never change your score.</Note>
      {ITEMS.filter((i) => i.kind === 'mystery').map(row)}
      {SHELVES.map(([title, slots]) => (
        <View key={title} style={{ gap: 12 }}>
          <Section title={title} />
          {looks().filter((i) => i.slot && slots.includes(i.slot)).map(row)}
        </View>
      ))}

      {seasonal.length > 0 ? (
        <>
          <Section title="This season only" />
          {seasonal.map(row)}
        </>
      ) : null}

      <ConfirmSheet open={pending !== null} title={pending ? confirmLine(pending) : 'Buy'} body={pending?.line} confirmLabel="Buy" onConfirm={confirm} onCancel={() => setPending(null)} />
      <Sheet open={restOpen} onClose={() => setRestOpen(false)} title="Plan a day off">
        <View style={{ gap: 12 }}>
          <T size={14} lh={19} color="sub">{`${rest.line} Costs ${rest.cost} Spark.`}</T>
          <Pills wrap options={dayLabels} value={restDay ? dayLabels[dayOptions.indexOf(restDay)] ?? '' : ''} onChange={(v) => setRestDay(dayOptions[dayLabels.indexOf(v)] ?? '')} />
          <Btn label="Plan it" disabled={!restDay} onPress={planDay} />
        </View>
      </Sheet>
    </Screen>
  );
}
