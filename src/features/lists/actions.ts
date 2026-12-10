/**
 * What other features may do to the lists. Other groups call these, never the store.
 * `addShop` is the Quick Add contract. `addFromSupply` is the Refill radar contract (STASH S1).
 */
import { live } from '@/lib/record';
import type { Money } from '@/lib/format';
import { useLists, type ShopInput, type ShopItem, type ShopSource } from './store';

/** Put an item on the shopping list. Returns its id. */
export function addShop(i: { name: string; aisle?: string; qty?: number; note?: string; source?: ShopSource }): string {
  const input: ShopInput = { name: i.name.trim(), aisle: i.aisle ?? 'Other', qty: i.qty ?? 1, note: i.note ?? '', source: i.source ?? 'manual' };
  return useLists.getState().addShop(input);
}

/** The open (unticked, not deleted) item made for this supply, if any. */
export const openSupplyItem = (supplyId: string): ShopItem | undefined =>
  live(useLists.getState().shop).find((i) => i.sourceId === supplyId && !i.done);

/**
 * Put a supply on the shopping list. Only one open item per supply: a second call returns `exists`.
 * The supply group passes its own name and aisle because lists never read the supplies store.
 */
export function addFromSupply(s: { id: string; name: string; aisle?: string; note?: string; lastPrice?: Money | null }): 'added' | 'exists' {
  if (openSupplyItem(s.id)) return 'exists';
  useLists.getState().addShop({ name: s.name.trim(), aisle: s.aisle ?? 'Other', qty: 1, note: s.note ?? '', source: 'supply', sourceId: s.id, lastPrice: s.lastPrice ?? null });
  return 'added';
}

/** A purchase was logged: remove the open list item for this supply. Returns how many went. */
export function removeSupplyItems(supplyId: string): number {
  const open = live(useLists.getState().shop).filter((i) => i.sourceId === supplyId && !i.done);
  open.forEach((i) => useLists.getState().removeShop(i.id));
  return open.length;
}

/** The supply was deleted: its list items become plain items. */
export function detachSupply(supplyId: string): void {
  useLists.getState().detachSource(supplyId);
}
