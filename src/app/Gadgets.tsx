import '@/features/gadgets/selectors';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { GadgetTile } from '@/features/gadgets/art';
import { byNewest, headsUp, totals, countLine } from '@/features/gadgets/logic';
import { gadgetTitle, useGadgets, type Gadget } from '@/features/gadgets/store';
import { Strong } from '@/features/care/form';
import { refUri } from '@/features/care/media';
import { monthYear, span } from '@/features/care/util';
import { formatMoney } from '@/lib/format';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Btn, ConfirmSheet, EmptyState, Grid, Group, Header, IconBtn, Note, Screen, Section, Sheet, T, toast, type RowSpec } from '@/ui';

/** Artboard: design/screens/Gadgets.dc.html (Tech flex) */

export default function Gadgets() {
  const { c } = useTheme();
  const today = useDayKey();
  const all = useGadgets((s) => s.items);
  const { update, remove, restore } = useGadgets.getState();
  const n = useStat('gadgets.count') ?? 0;
  const items = live(all).sort(byNewest);
  const [menu, setMenu] = useState<Gadget | null>(null);
  const [asking, setAsking] = useState<Gadget | null>(null);

  const rows: RowSpec[] = headsUp(items, today).map((h) =>
    h.kind === 'warranty'
      ? {
          key: `w${h.gadget.id}`, lead: 'bell', title: `${h.name} warranty`,
          sub: h.inDays === 0 ? 'Ends today' : h.inDays > 0 ? `Ends in ${span(h.inDays)}` : `Ended ${span(-h.inDays)} ago`,
          trail: <Strong color={h.inDays < 0 ? 'danger' : 'sub'}>{monthYear(h.until)}</Strong>, onPress: () => go('GadgetItem', { id: h.gadget.id }),
        }
      : {
          key: `b${h.gadget.id}`, lead: 'doc', title: `No bill for ${h.name} yet`, sub: 'Keep it for returns and claims',
          trail: (
            <Pressable onPress={() => update(h.gadget.id, { billDismissed: true })} accessibilityRole="button" accessibilityLabel={`Not needed for ${h.name}`}
              style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
              <T size={15} lh={20} w={600} color="sub" center>Not needed</T>
            </Pressable>
          ),
          onPress: () => go('GadgetAdd', { id: h.gadget.id }),
        },
  );
  const paid = totals(items);

  const doDelete = (g: Gadget) => {
    setAsking(null);
    remove(g.id);
    toast(`${gadgetTitle(g)} deleted`, { ms: 6000, action: { label: 'Undo', onPress: () => restore(g.id) } });
  };

  return (
    <Screen tab="stuff" gap={14}
      header={<Header title="Tech flex" sub={n ? `${countLine(n)}. Bills in one place.` : countLine(0)} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add gadget" to="GadgetAdd" />} />}>
      {items.length === 0 ? (
        <EmptyState icon="laptop" title="Your tech goes here" body="Add a gadget and its bill. When the warranty is about to end, you get a nudge." action={{ label: 'Add a gadget', to: 'GadgetAdd' }} />
      ) : (
        <Grid cols={2} gap={12}>
          {items.map((g) => (
            <Pressable key={g.id} onPress={() => go('GadgetItem', { id: g.id })} onLongPress={() => setMenu(g)} accessibilityRole="link"
              accessibilityLabel={`${gadgetTitle(g)}, got it ${monthYear(g.boughtOn, 'long')}`} accessibilityHint="Long press for edit and delete"
              style={({ pressed }) => ({ backgroundColor: c.card, borderRadius: 22, paddingTop: 10, paddingHorizontal: 12, paddingBottom: 14, minHeight: 44, opacity: pressed ? 0.7 : 1 })}>
              <GadgetTile type={g.type} photo={g.photos[0] ? refUri(g.photos[0]) : undefined} h={108} art={96} radius={16} />
              <T w={600} lh={22} style={{ marginTop: 10 }}>{gadgetTitle(g)}</T>
              <T size={14} lh={19} color="sub">Got it {monthYear(g.boughtOn)}</T>
            </Pressable>
          ))}
        </Grid>
      )}
      {paid.length ? <Note>{`Total paid ${paid.map((m) => formatMoney(m)).join(' and ')}`}</Note> : null}
      {rows.length ? <Section title="Heads up" /> : null}
      {rows.length ? <Group rows={rows} /> : null}
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu ? gadgetTitle(menu) : ''}>
        <Btn label="Edit" kind="s" onPress={() => { const g = menu; setMenu(null); if (g) go('GadgetAdd', { id: g.id }); }} />
        <Btn label="Delete" kind="s" onPress={() => { setAsking(menu); setMenu(null); }} />
      </Sheet>
      <ConfirmSheet open={!!asking} title={asking ? `Delete ${gadgetTitle(asking)}?` : ''} body="Its photos and bill go too" confirmLabel="Delete" danger onConfirm={() => asking && doDelete(asking)} onCancel={() => setAsking(null)} />
    </Screen>
  );
}
