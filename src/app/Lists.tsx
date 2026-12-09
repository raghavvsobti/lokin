import { CheckList, tick, type CheckRow } from '@/features/stash/parts';
import { useLists, wishExtra, wishSub, type ListSeg } from '@/features/lists/store';
import { Header, IconBtn, Note, Screen, Seg } from '@/ui';

/** Artboard: design/screens/Lists.dc.html */

const SEGS: readonly ListSeg[] = ['Shopping', 'Wishlist'];

export default function Lists() {
  const seg = useLists((s) => s.seg);
  const setSeg = useLists((s) => s.setSeg);
  const shop = useLists((s) => s.shop);
  const wish = useLists((s) => s.wish);
  const toggleShop = useLists((s) => s.toggleShop);
  const removeShop = useLists((s) => s.removeShop);
  const removeWish = useLists((s) => s.removeWish);
  const wishToShop = useLists((s) => s.wishToShop);
  const w = seg === 'Wishlist';

  const rows: CheckRow[] = w
    ? wish.map((i) => ({ key: i.id, title: i.name, sub: wishSub(i), extra: wishExtra(i), on: false, onPress: () => { tick(); wishToShop(i.id); }, onLongPress: () => removeWish(i.id) }))
    : shop.map((i) => ({ key: i.id, title: i.name, sub: i.note ? `${i.aisle}, ${i.note}` : i.aisle, extra: i.qty > 1 ? `${i.qty}` : '', on: i.done, onPress: () => { tick(); toggleShop(i.id); }, onLongPress: () => removeShop(i.id) }));

  const empty = w ? 'Nothing on the wishlist. Tap + to add.' : 'All bought. Tap + to add.';
  return (
    <Screen tab="stuff" header={<Header title={seg} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" to="ListAdd" />} />}>
      <Seg options={SEGS} value={seg} onChange={setSeg} />
      {rows.length ? <CheckList rows={rows} minH={58} /> : null}
      <Note>{rows.length ? (w ? 'Tap when it’s treat yourself day.' : 'Tap to tick it off.') : empty}</Note>
    </Screen>
  );
}
