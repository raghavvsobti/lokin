import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { openLink, shareText, tick, BtnRow, CheckList, type CheckRow } from '@/features/stash/parts';
import { shopText } from '@/features/lists/logic';
import { boughtFromList } from '@/features/supplies/actions';
import { useSupplies } from '@/features/supplies/store';
import { AISLES, sortedWishes, useLists, wishSub, type ListSeg, type ShopItem } from '@/features/lists/store';
import { useTheme } from '@/theme';
import { Btn, EmptyState, H2, Header, IconBtn, Note, Screen, Seg, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Lists.dc.html */

const SEGS: readonly ListSeg[] = ['Shopping', 'Wishlist'];

export default function Lists() {
  const seg = useLists((s) => s.seg);
  const setSeg = useLists((s) => s.setSeg);
  const shopAll = useLists((s) => s.shop);
  const wishAll = useLists((s) => s.wish);
  const userAisles = useLists((s) => s.aisles);
  const a = useLists.getState();
  const [menu, setMenu] = useState<ShopItem | null>(null);
  const w = seg === 'Wishlist';

  const shop = live(shopAll);
  const wishes = sortedWishes(wishAll);
  const open = shop.filter((i) => !i.done);
  const bought = shop.filter((i) => i.done);

  const delShop = (i: ShopItem) => {
    a.removeShop(i.id);
    setMenu(null);
    toast(`Deleted ${i.name}.`, { action: { label: 'Undo', onPress: () => a.restoreShop(i.id) }, ms: 10_000 });
  };
  /** A ticked item that was made for a supply offers to log the buy (STASH S1). Ignoring it changes nothing. */
  const offerLog = (i: ShopItem) => {
    const id = i.sourceId;
    if (i.done || i.source !== 'supply' || !id || !useSupplies.getState().items.some((x) => x.id === id && x.deletedAt === null)) return;
    toast(`Bought ${i.name}?`, { action: { label: 'Log it', onPress: () => { boughtFromList(id); } }, ms: 10_000 });
  };
  const shopRow = (i: ShopItem, grouped = false): CheckRow => ({
    key: i.id, title: i.name, sub: grouped ? i.note || undefined : i.note ? `${i.aisle}, ${i.note}` : i.aisle, extra: i.qty > 1 ? String(i.qty) : '', on: i.done,
    label: `${i.name}, ${i.aisle}, ${i.qty}`,
    onPress: () => { tick(); a.toggleShop(i.id); offerLog(i); },
    onBody: () => go('ListAdd', { item: i.id }),
    onLongPress: () => setMenu(i),
    onDelete: () => delShop(i),
  });

  const aisleOrder = [...AISLES, ...userAisles.filter((x) => !(AISLES as readonly string[]).includes(x))];
  const extraAisles = [...new Set(open.map((i) => i.aisle))].filter((x) => !aisleOrder.includes(x));
  const groups = [...aisleOrder, ...extraAisles].map((name) => ({ name, rows: open.filter((i) => i.aisle === name) })).filter((g) => g.rows.length);

  const move = (id: string, name: string) => {
    tick();
    const shopId = a.moveWish(id);
    if (shopId) toast(`${name} is on the shopping list. Adulting.`, { action: { label: 'Undo', onPress: () => a.undoMoveWish(id, shopId) }, ms: 10_000 });
  };
  const wishRows: CheckRow[] = wishes.map((i) => ({
    key: i.id, title: i.name, sub: wishSub(i), on: false, label: i.name,
    onPress: () => go('ListAdd', { item: i.id, kind: 'wish' }),
    lead: (
      <MoveBtn onPress={() => move(i.id, i.name)} />
    ),
    action: i.link ? { label: 'Link', onPress: () => void openLink(i.link) } : undefined,
    onDelete: () => {
      a.removeWish(i.id);
      toast(`Deleted ${i.name}.`, { action: { label: 'Undo', onPress: () => a.restoreWish(i.id) }, ms: 10_000 });
    },
  }));

  const clear = () => {
    const ids = a.clearBought();
    if (ids.length) toast(`Cleared ${ids.length} bought.`, { action: { label: 'Undo', onPress: () => a.restoreMany(ids) }, ms: 10_000 });
  };

  const emptyText = w ? 'Nothing on the wishlist. Dream a little. Tap +.' : shop.length ? 'All bought. Tap + for round two.' : 'Nothing to buy. Fridge full? Tap + when it is not.';
  const any = w ? wishRows.length > 0 : open.length > 0;

  return (
    <Screen tab="stuff" header={<Header title={seg} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" to="ListAdd" />} />}>
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      {!w && (bought.length || open.length) ? (
        <BtnRow>
          {bought.length ? <Btn label="Clear bought" kind="s" onPress={clear} style={{ flex: 1 }} /> : null}
          {open.length ? <Btn label="Share" kind="s" onPress={() => void shareText('Shopping list', shopText(shopAll))} style={{ flex: 1 }} /> : null}
        </BtnRow>
      ) : null}
      {w && wishRows.length ? <CheckList rows={wishRows} minH={58} /> : null}
      {!w ? groups.map((g) => (
        <View key={g.name} style={{ gap: 8 }}>
          <H2 title={g.name} />
          <CheckList rows={g.rows.map((r) => shopRow(r, true))} minH={58} />
        </View>
      )) : null}
      {!w && bought.length ? (
        <View style={{ gap: 8 }}>
          <H2 title="Bought" />
          <CheckList rows={bought.map((r) => shopRow(r))} minH={58} />
        </View>
      ) : null}
      {!any && (w || !bought.length) ? (
        <EmptyState icon="bag" title={w ? 'Nothing on the wishlist' : 'Nothing to buy'} body={w ? 'Dream a little. Tap + when something catches your eye.' : shop.length ? 'All bought. Tap + for round two.' : 'Fridge full? Add something when it is not.'} action={{ label: w ? 'Add a wish' : 'Add an item', to: 'ListAdd' }} />
      ) : (
        <>
          <Note>{any ? (w ? 'Tap when it’s treat yourself day.' : 'Tap to tick it off. Swipe to bin it.') : emptyText}</Note>
          <Btn label={w ? 'Add a wish' : 'Add an item'} kind="s" to="ListAdd" />
        </>
      )}
      <Sheet open={!!menu} onClose={() => setMenu(null)} title={menu?.name ?? 'Item'}>
        <View style={{ gap: 8 }}>
          <Btn label="Edit" kind="s" onPress={() => { const id = menu?.id; setMenu(null); if (id) go('ListAdd', { item: id }); }} />
          <Btn label="Delete" kind="s" onPress={() => menu && delShop(menu)} />
        </View>
      </Sheet>
    </Screen>
  );
}

function MoveBtn({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Move to shopping" style={{ minHeight: 44, minWidth: 44, maxWidth: 96, paddingHorizontal: 10, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={13} lh={16} w={600} center>Move to shopping</T>
    </Pressable>
  );
}
