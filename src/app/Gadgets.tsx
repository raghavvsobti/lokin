import { Pressable } from 'react-native';

import { GadgetTile } from '@/features/gadgets/art';
import { useGadgets } from '@/features/gadgets/store';
import { daysFromNow, fmtMonYear, span } from '@/features/home/dates';
import { Strong } from '@/features/home/form';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Grid, Group, Header, IconBtn, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Gadgets.dc.html (Tech flex) */

/** Warranties ending within this many days show under Heads up. */
const SOON = 120;

export default function Gadgets() {
  const { c } = useTheme();
  const items = useGadgets((s) => s.items);

  const heads: RowSpec[] = [];
  for (const g of items) {
    if (g.warrantyUntil) {
      const left = daysFromNow(g.warrantyUntil);
      if (left >= 0 && left <= SOON) {
        heads.push({ key: `w${g.id}`, lead: 'bell', title: `${g.name} warranty`, sub: left === 0 ? 'Ends today' : `Ends in ${span(left)}`, trail: <Strong>{fmtMonYear(g.warrantyUntil)}</Strong>, to: 'GadgetItem', onPress: () => go('GadgetItem', { id: g.id }) });
      }
    }
  }
  for (const g of items) {
    if (!g.bill) heads.push({ key: `b${g.id}`, lead: 'doc', title: `${g.name} has no bill`, sub: 'Add it while you still can', trail: 'Add', to: 'GadgetAdd', onPress: () => go('GadgetAdd', { id: g.id }) });
  }

  return (
    <Screen tab="stuff" gap={14}
      header={<Header title="Tech flex" sub={`${items.length} ${items.length === 1 ? 'gadget' : 'gadgets'}. Bills in one place.`} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add gadget" to="GadgetAdd" />} />}>
      <Grid cols={2} gap={12}>
        {items.map((g) => (
          <Pressable key={g.id} onPress={() => go('GadgetItem', { id: g.id })} accessibilityRole="link"
            style={({ pressed }) => ({ backgroundColor: c.card, borderRadius: 22, paddingTop: 10, paddingHorizontal: 12, paddingBottom: 14, opacity: pressed ? 0.7 : 1 })}>
            <GadgetTile type={g.type} photo={g.photos[0]} h={108} art={96} radius={16} />
            <T w={600} lh={22} style={{ marginTop: 10 }}>{g.name}</T>
            <T size={14} lh={19} color="sub">Got it {fmtMonYear(g.boughtOn)}</T>
          </Pressable>
        ))}
      </Grid>
      {heads.length ? <Section title="Heads up" /> : null}
      {heads.length ? <Group rows={heads} /> : null}
    </Screen>
  );
}
