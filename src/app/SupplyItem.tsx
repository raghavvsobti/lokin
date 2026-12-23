import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Gone, PickSheet } from '@/features/care/form';
import { explainGate } from '@/features/care/pings';
import { fullDay, span } from '@/features/care/util';
import { addToList, clearReminder, deleteSupply, remindMe, useOnListSupply } from '@/features/supplies/actions';
import { LogBuySheet } from '@/features/supplies/LogBuy';
import { buysOf, level, leftLine } from '@/features/supplies/logic';
import { useSupplies, useSupply, type Purchase } from '@/features/supplies/store';
import { removeFromSupplyBuys } from '@/features/supplies/undo';
import { formatMoney } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, ConfirmSheet, Group, Header, Hero, NavBtn, Screen, Section, Sheet, T, toast, Track } from '@/ui';

/** Artboard: design/screens/SupplyItem.dc.html */

const LASTS = [7, 14, 21, 30, 45, 60, 90, 120, 180, 365].map((d) => ({ label: span(d), value: d }));
const LEVELS = [10, 25, 50].map((p) => ({ label: `${p}% left`, value: p }));

export default function SupplyItem() {
  const { id, buy } = useLocalSearchParams<{ id?: string; buy?: string }>();
  const s = useSupply(id);
  const today = useDayKey();
  const purchases = useSupplies((st) => st.purchases);
  const onList = useOnListSupply(id ?? '');
  const [sheet, setSheet] = useState<'buy' | 'lasts' | 'level' | 'off' | 'delete' | null>(null);
  const [editing, setEditing] = useState<Purchase | undefined>();
  useEffect(() => { if (buy === '1') setSheet('buy'); }, [buy]);

  // No id: the layout is already sending us to the list, so show nothing instead of flashing an error.
  if (!s && !id) return <Screen tab="stuff">{null}</Screen>;
  if (!s) return <Gone title="Refill item" line="This item is gone." back={{ label: 'Refill radar', to: 'Supplies' }} />;

  const { update, usePace } = useSupplies.getState();
  const buys = buysOf(purchases, s.id);
  const l = level(s, buys, today);
  const learned = buys.length >= 2;
  const headline = !l.known ? (s.stocked ? 'Unknown' : 'Not bought yet') : learned ? `${l.pct}%` : span(l.daysLeft);
  const line = !l.known ? (s.stocked ? 'Log your next buy and Betterish keeps count' : 'Log your first buy and Betterish keeps count') : l.daysLeft > 0 ? `${leftLine(l)} ${learned ? 'at your pace' : 'left'}` : 'Ran out. Time to restock';
  const aria = `${s.name}, ${l.known ? (l.daysLeft > 0 ? `about ${span(l.daysLeft)} left` : 'ran out') : s.stocked ? 'level unknown' : 'not bought yet'}${l.known && !learned ? ', a guess' : ''}`;
  const reminder = async () => {
    if (s.reminder) return setSheet('off');
    haptic.tap();
    const r = await remindMe(s.id);
    if (explainGate(r.gate, 'refill')) toast(`Reminder set for ${s.name}`);
  };
  const addOrOpen = () => { if (onList) go('Lists'); else { addToList(s.id); toast(`${s.name} is on your list`); } };
  const doDelete = () => {
    setSheet(null);
    deleteSupply(s.id);
    toast(`${s.name} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => useSupplies.getState().restore(s.id) } });
    go('Supplies');
  };

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title={s.name} sub={s.seg} back={{ label: 'Refill radar', to: 'Supplies' }} right={<NavBtn label="Edit" onPress={() => go('SupplyAdd', { id: s.id })} />} />}>
      <Hero bg={HERO.butter} pad={20}>
        <View accessible accessibilityLabel={aria}>
          <T size={15} lh={20}>Left</T>
          <T size={44} lh={48} w={800} title em={-0.03}>{headline}</T>
          <T style={{ marginTop: 2, marginBottom: l.known && !learned ? 4 : 12 }}>{line}</T>
          {l.known && !learned ? <T size={14} lh={19} style={{ marginBottom: 12 }}>A guess for now. Log another buy and Betterish learns your pace</T> : null}
        </View>
        {l.known ? <View accessible accessibilityRole="progressbar" accessibilityLabel={`${s.name} level`} accessibilityValue={{ min: 0, max: 100, now: l.pct }}><Track pct={l.pct} h={10} color="#17140f" /></View> : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          {l.known && !l.low ? <Btn label={s.reminder ? 'Reminder set' : 'Remind me'} onPress={() => void reminder()} style={{ flex: 1, paddingHorizontal: 16 }} /> : null}
          {/* Running out is the moment for the list: it leads, and Bought it sits next to it for when you are already back from the shop. */}
          <Btn label={onList ? 'On your list' : 'Add to list'} kind={l.known && !l.low ? 's' : 'p'} onPress={addOrOpen} style={{ flex: 1, paddingHorizontal: 16 }} />
          {!l.known || l.low ? <Btn label="Bought it" kind="s" onPress={() => { setEditing(undefined); setSheet('buy'); }} style={{ flex: 1, paddingHorizontal: 16 }} /> : null}
        </View>
      </Hero>
      {l.known && learned && l.runsOut ? <T size={15} lh={20} color="sub">{`Runs out about ${fullDay(l.runsOut)}`}</T> : null}
      {l.known ? <Group rows={[l.low
        ? { lead: 'bell', title: s.reminder ? 'Reminder set' : 'Remind me', sub: s.reminder ? 'Tap to turn it off' : 'A ping at 9 am', onPress: () => void reminder() }
        : { lead: 'bag', title: 'Bought it', sub: 'Log a new buy', onPress: () => { setEditing(undefined); setSheet('buy'); } }]} /> : null}
      {buys.length ? <Section title="Bought" /> : null}
      {buys.length ? (
        <Group rows={buys.map((b) => ({
          key: b.id,
          title: fullDay(b.date, 'long'),
          sub: [b.store, b.size].filter(Boolean).join('. ') || undefined,
          trail: b.price ? formatMoney(b.price) : undefined,
          onPress: () => { setEditing(b); setSheet('buy'); },
        }))} />
      ) : null}
      {buys.length ? (
        <View style={{ gap: 8 }}>
          {buys.slice(0, 1).map((b) => (
            <Pressable key={b.id} onPress={() => removeFromSupplyBuys(b.id)} accessibilityRole="button" accessibilityLabel={`Delete the buy on ${fullDay(b.date, 'long')}`} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T size={15} color="sub">Delete the latest buy</T>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Group rows={[
        { title: 'Lasts about', sub: s.lastsManual ? 'Set by you' : learned ? 'Your pace' : 'A guess', trail: span(s.lastsDays), onPress: () => setSheet('lasts') },
        { lead: 'bell', title: 'Remind me when', trail: `${s.remindAt}% left`, onPress: () => setSheet('level') },
      ]} />
      <Btn label="Delete this item" kind="s" onPress={() => setSheet('delete')} />

      <LogBuySheet open={sheet === 'buy'} supplyId={s.id} purchase={editing} onClose={() => { setSheet(null); setEditing(undefined); }} />
      <PickSheet open={sheet === 'lasts'} title="Lasts about" options={LASTS} current={s.lastsDays}
        onClose={() => setSheet(null)} onPick={(d) => { update(s.id, { lastsDays: d, lastsManual: true }); setSheet(null); }}
        custom={{ label: 'Or type your own', units: [{ label: 'days', factor: 1 }, { label: 'weeks', factor: 7 }, { label: 'months', factor: 30 }], min: 1, max: 1825, set: (n) => n }} />
      <PickSheet open={sheet === 'level'} title="Remind me when" options={LEVELS} current={s.remindAt}
        onClose={() => setSheet(null)} onPick={(p) => { update(s.id, { remindAt: p }); setSheet(null); }}
        custom={{ label: 'Or type a percent from 5 to 90', units: [{ label: '%', factor: 1 }], min: 5, max: 90, set: (n) => n }} />
      <Sheet open={sheet === 'off'} onClose={() => setSheet(null)} title="Turn off reminder">
        <T color="sub">We will stop pinging you about {s.name}. It stays on your list.</T>
        <Btn label="Turn off" onPress={() => { clearReminder(s.id); setSheet(null); }} />
        <Btn label="Keep" kind="s" onPress={() => setSheet(null)} />
      </Sheet>
      <ConfirmSheet open={sheet === 'delete'} title={`Delete ${s.name}? Its buys go too`} confirmLabel="Delete" danger onConfirm={doDelete} onCancel={() => setSheet(null)} />
      {s.lastsManual ? <Btn label="Use my pace" kind="s" onPress={() => usePace(s.id)} /> : null}
    </Screen>
  );
}
