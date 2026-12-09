import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { fmtShort, rupees } from '@/features/home/dates';
import { tick } from '@/features/home/device';
import { SEGS, buyLine, leftLine, level, useSupplies, type Seg, type Supply } from '@/features/supplies/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Card, Group, Header, IconBtn, Note, Screen, Seg as SegCtl, T, Track } from '@/ui';

/** Artboard: design/screens/Supplies.dc.html (Refill radar) */

const LOW = '#ff6a13';

function Row({ s, first }: { s: Supply; first: boolean }) {
  const { c } = useTheme();
  const remind = useSupplies((st) => st.remind);
  const { pct, low } = level(s);
  return (
    <View style={{ paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => go('SupplyItem', { id: s.id })} accessibilityRole="link" style={{ flex: 1, minWidth: 0 }}>
          <T w={600} lh={22}>{s.name}</T>
          <T size={14} lh={19} color="sub">{buyLine(s)}</T>
        </Pressable>
        <Pressable onPress={() => { tick(); remind(s.id); }} accessibilityRole="button" accessibilityState={{ selected: s.reminder }} hitSlop={4}
          style={({ pressed }) => ({ minHeight: 40, paddingVertical: 4, paddingHorizontal: 14, borderRadius: 20, backgroundColor: s.reminder ? c.fill : c.ink, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
          <T size={15} w={600} color={s.reminder ? c.ink : c.onink}>{s.reminder ? 'Reminder set' : 'Remind'}</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
        <View style={{ flex: 1 }}><Track pct={pct} h={8} color={low ? LOW : c.tint} /></View>
        <T size={14} lh={19} w={low ? 600 : 400} color={low ? 'ink' : 'sub'}>{pct}% left. {leftLine(s)}</T>
      </View>
    </View>
  );
}

export default function Supplies() {
  const [seg, setSeg] = useState<Seg>('Groceries');
  const items = useSupplies((st) => st.items);
  const trip = useSupplies((st) => [...st.trips].sort((a, b) => (a.date < b.date ? 1 : -1))[0]);
  const list = items.filter((s) => s.seg === seg).sort((a, b) => level(a).pct - level(b).pct);
  const low = list.filter((s) => level(s).low).length;

  return (
    <Screen tab="stuff" gap={14}
      header={<Header title="Refill radar" sub={low ? `${low} running low` : 'All stocked up'} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" onPress={() => go('SupplyAdd', { seg })} />} />}>
      <SegCtl options={SEGS} value={seg} onChange={setSeg} />
      {list.length ? (
        <Card padH={16} padV={2}>
          {list.map((s, i) => <Row key={s.id} s={s} first={i === 0} />)}
        </Card>
      ) : (
        <Card><T color="sub">Nothing here yet. Tap + to add what you buy again and again.</T></Card>
      )}
      {trip ? (
        <Group rows={[{ lead: 'bag', title: 'Grocery trips', sub: `Last: ${trip.store}, ${fmtShort(trip.date)}. ${trip.items} items`, trail: rupees(trip.total), to: 'Lists' }]} />
      ) : null}
      <Note>Running low? Tap Remind. It lands in Reminders and your shopping list, with the last price.</Note>
    </Screen>
  );
}
