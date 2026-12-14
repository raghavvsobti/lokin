import '@/features/supplies/selectors';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { LOW } from '@/features/car/colors';
import { explainGate } from '@/features/care/pings';
import { fullDay, span } from '@/features/care/util';
import { addToList, deleteSupply, remindMe, useOnListSupply } from '@/features/supplies/actions';
import { buyLine, buysOf, derivedTrips, level, levelLine, tripLine } from '@/features/supplies/logic';
import { SEGS, useSupplies, type Seg, type Supply } from '@/features/supplies/store';
import { formatMoney } from '@/lib/format';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useDayKey, type Day } from '@/lib/time';
import { useTheme } from '@/theme';
import { Drain } from '@/features/fx/Gauges';
import { Btn, Card, ConfirmSheet, Group, Header, IconBtn, Note, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Supplies.dc.html (Refill radar) */

const NOTHING = 'Nothing here yet. Tap + to add what you buy again and again.';

function Row({ s, today, first, onMenu }: { s: Supply; today: Day; first: boolean; onMenu: (s: Supply) => void }) {
  const { c } = useTheme();
  const purchases = useSupplies((st) => st.purchases);
  const buys = buysOf(purchases, s.id);
  const l = level(s, buys, today);
  const onList = useOnListSupply(s.id);
  const label = l.known && l.last ? `${s.name}, ${l.daysLeft > 0 ? `about ${span(l.daysLeft)} left` : 'ran out'}, bought ${fullDay(l.last.date, 'long')}` : `${s.name}, ${s.stocked ? 'have it, level unknown' : 'not bought yet'}`;
  const act = async (name: string) => {
    if (name === 'bought') go('SupplyItem', { id: s.id, buy: '1' });
    else if (name === 'remind') { const r = await remindMe(s.id); explainGate(r.gate, 'refill'); }
    else if (name === 'edit') go('SupplyAdd', { id: s.id });
    else onMenu(s);
  };
  const pill = onList ? 'On your list' : 'Add to list';
  return (
    <View style={{ paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
        <Pressable onPress={() => go('SupplyItem', { id: s.id })} onLongPress={() => onMenu(s)} accessibilityRole="link" accessibilityLabel={label}
          accessibilityActions={[{ name: 'bought', label: 'Bought it' }, { name: 'remind', label: 'Remind me' }, { name: 'edit', label: 'Edit' }, { name: 'delete', label: 'Delete' }]}
          onAccessibilityAction={(e) => void act(e.nativeEvent.actionName)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, minHeight: 44, justifyContent: 'center' }}>
          <T w={600} lh={22}>{s.name}</T>
          <T size={14} lh={19} color="sub">{buyLine(l.last, today, s.stocked)}</T>
        </Pressable>
        <Pressable onPress={() => { if (onList) go('Lists'); else { addToList(s.id); toast(`${s.name} is on your list`); } }} accessibilityRole="button" accessibilityLabel={`${pill}, ${s.name}`}
          style={({ pressed }) => ({ minHeight: 44, paddingVertical: 4, paddingHorizontal: 14, borderRadius: 22, backgroundColor: onList || !l.low ? c.fill : c.ink, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <T size={15} w={600} color={onList || !l.low ? c.ink : c.onink}>{pill}</T>
        </Pressable>
      </View>
      {l.known ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4, marginTop: 8 }}>
          <View style={{ flexGrow: 1, flexBasis: 100 }}><Drain pct={l.pct / 100} height={10} color={l.low ? LOW : c.tint} label={`${s.name}, ${l.pct}% left`} /></View>
          <T size={14} lh={19} w={l.low ? 600 : 400} color={l.low ? 'ink' : 'sub'}>{levelLine(l, buys.length)}</T>
        </View>
      ) : null}
    </View>
  );
}

export default function Supplies() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ seg?: string }>();
  const today = useDayKey();
  const [seg, setSeg] = useState<Seg>((SEGS as readonly string[]).includes(params.seg ?? '') ? (params.seg as Seg) : 'Groceries');
  const [menu, setMenu] = useState<Supply | null>(null);
  const [asking, setAsking] = useState<Supply | null>(null);
  const all = useSupplies((st) => st.items);
  const purchases = useSupplies((st) => st.purchases);
  const lows = useStat('supplies.low') ?? [];
  const items = live(all);
  const mine = items
    .filter((s) => s.seg === seg)
    .map((s) => ({ s, l: level(s, buysOf(purchases, s.id), today) }))
    .sort((a, b) => (a.l.known === b.l.known ? (a.l.low === b.l.low ? a.l.exact - b.l.exact || a.s.name.localeCompare(b.s.name) : a.l.low ? -1 : 1) : a.l.known ? -1 : 1));
  const badge = (g: Seg) => lows.filter((x) => x.seg === g).length;
  const trip = derivedTrips(purchases)[0];
  const sub = lows.length ? `${lows.length} running low` : items.length ? 'All stocked up' : 'Nothing tracked yet';

  const doDelete = (s: Supply) => {
    setAsking(null);
    deleteSupply(s.id);
    toast(`${s.name} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => useSupplies.getState().restore(s.id) } });
  };

  return (
    <Screen tab="stuff" gap={14}
      header={<Header title="Refill radar" sub={sub} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" onPress={() => go('SupplyAdd', { seg })} />} />}>
      <View style={{ flexDirection: 'row', backgroundColor: c.fill, borderRadius: 26, padding: 4 }} accessibilityRole="tablist">
        {SEGS.map((o) => (
          <Pressable key={o} onPress={() => setSeg(o)} accessibilityRole="tab" accessibilityState={{ selected: o === seg }} accessibilityLabel={badge(o) ? `${o}, ${badge(o)} low` : o}
            style={{ flex: 1, minWidth: 44, minHeight: 44, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 22, backgroundColor: o === seg ? c.seg : 'transparent', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 2 }}>
            {/* On a narrow phone or a big font the count drops under the name instead of sitting on top of it. */}
            <T size={15} lh={19} w={600} center>{o}</T>
            {badge(o) ? <View style={{ flexShrink: 0, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: LOW, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}><T size={12} lh={16} w={700} color="#17140f">{String(badge(o))}</T></View> : null}
          </Pressable>
        ))}
      </View>
      {mine.length ? (
        <Card padH={16} padV={2}>
          {mine.map((x, i) => <Row key={x.s.id} s={x.s} today={today} first={i === 0} onMenu={setMenu} />)}
        </Card>
      ) : (
        <Card>
          <T color="sub" style={{ marginBottom: 12 }}>{NOTHING}</T>
          <Btn label={`Add to ${seg}`} onPress={() => go('SupplyAdd', { seg })} />
        </Card>
      )}
      {trip ? (
        <Group rows={[{ lead: 'bag', title: 'Grocery trips', sub: tripLine(trip, today), trail: trip.total.map((m) => formatMoney(m)).join(' and ') || undefined, to: 'Lists' }]} />
      ) : null}
      <Note>Running low? Tap Add to list. It lands on your shopping list with the last price, and pings you if refill pings are on.</Note>
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name ?? ''}>
        <Btn label="Bought it" kind="s" onPress={() => { const s = menu; setMenu(null); if (s) go('SupplyItem', { id: s.id, buy: '1' }); }} />
        <Btn label="Remind me" kind="s" onPress={async () => { const s = menu; setMenu(null); if (s) { const r = await remindMe(s.id); if (explainGate(r.gate, 'refill')) toast(`Reminder set for ${s.name}`); } }} />
        <Btn label="Edit" kind="s" onPress={() => { const s = menu; setMenu(null); if (s) go('SupplyAdd', { id: s.id }); }} />
        <Btn label="Delete" kind="s" onPress={() => { setAsking(menu); setMenu(null); }} />
      </Sheet>
      <ConfirmSheet open={!!asking} title={asking ? `Delete ${asking.name}? Its buys go too` : ''} confirmLabel="Delete" danger onConfirm={() => asking && doDelete(asking)} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
