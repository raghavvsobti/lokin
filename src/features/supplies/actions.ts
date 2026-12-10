/**
 * What happens when a person acts on a supply, across features (S1). The store holds the data and
 * the planner makes the pings, so this file only decides, and writes to the shopping list through
 * `lists/actions`. Screens call these and show the words they return.
 */
import { pingGate, type PingGate } from '@/features/care/pings';
import { addFromSupply, detachSupply, openSupplyItem, removeSupplyItems } from '@/features/lists/actions';
import '@/features/lists/selectors';
import { useStat } from '@/lib/stats';
import { addDays, atMin, dayKey, now, type Day } from '@/lib/time';
import { PING_MIN } from '@/features/care/util';
import { buysOf, level, pingDay } from './logic';
import { useSupplies, type PurchaseInput, type Supply } from './store';

const get = () => useSupplies.getState();

/** Put the supply on the shopping list with its last price in the note. `exists` when it already is. */
export function addToList(supplyId: string): 'added' | 'exists' | 'gone' {
  const s = get().items.find((x) => x.id === supplyId && x.deletedAt === null);
  if (!s) return 'gone';
  const last = buysOf(get().purchases, supplyId)[0];
  return addFromSupply({ id: supplyId, name: s.name, note: last?.store ? `Last from ${last.store}` : undefined, lastPrice: last?.price ?? null });
}

/** The next 9 am day: today while it is earlier, else tomorrow. */
export const nextNine = (at = now()): Day => (atMin(dayKey(at), PING_MIN) > at ? dayKey(at) : addDays(dayKey(at), 1));

/** The day a Remind me ping rings: when the item gets low, or the next 9 am when it already is. */
export function remindDayFor(s: Pick<Supply, 'lastsDays' | 'remindAt'>, last: Parameters<typeof pingDay>[1], at = now()): Day {
  const low = pingDay({ ...s, reminder: false }, last);
  return low && low >= dayKey(at) && atMin(low, PING_MIN) > at ? low : nextNine(at);
}

/**
 * Remind me: the item goes on the list and one ping is set. The ping needs the Refill switch and the phone's
 * permission, and `reminder` stays false without them.
 */
export async function remindMe(supplyId: string): Promise<{ gate: PingGate; list: 'added' | 'exists' | 'gone' }> {
  const list = addToList(supplyId);
  if (list === 'gone') return { gate: 'ok', list };
  const gate = await pingGate('refill');
  if (gate === 'ok') {
    const s = get().items.find((x) => x.id === supplyId) as Supply;
    get().update(supplyId, { reminder: true, remindDay: remindDayFor(s, buysOf(get().purchases, supplyId)[0]) });
  }
  return { gate, list };
}

/** Turn the Remind me ping off. The item stays on the list. */
export function clearReminder(supplyId: string): void {
  get().update(supplyId, { reminder: false, remindDay: undefined });
}

/** "I bought it": logs the buy, ends the reminder and takes the item off the list. */
export function buyIt(supplyId: string, input: PurchaseInput): string {
  const id = get().addPurchase(supplyId, input);
  removeSupplyItems(supplyId);
  return id;
}

/**
 * Lists "Bought Toor dal? Log it" (S1): log a buy dated today with last time's size and store, and no
 * price (never invented). Returns the purchase id, or null when the supply is gone.
 */
export function boughtFromList(supplyId: string, on: Day = dayKey()): string | null {
  if (!get().items.some((x) => x.id === supplyId && x.deletedAt === null)) return null;
  const last = buysOf(get().purchases, supplyId)[0];
  return buyIt(supplyId, { date: on, ...(last?.size ? { size: last.size } : {}), ...(last?.store ? { store: last.store } : {}) });
}

/** Delete a supply. Its list items stay as plain items. Undo with `get().restore(id)`. */
export function deleteSupply(supplyId: string): void {
  get().remove(supplyId);
  detachSupply(supplyId);
}

export const isOnList = (supplyId: string): boolean => !!openSupplyItem(supplyId);

/** True while an open shopping item exists for this supply. */
export const useOnListSupply = (supplyId: string): boolean =>
  useStat('lists.onList', supplyId) ?? false;

/** The level of one supply today, for callers outside the store. */
export function levelOf(supplyId: string, today = dayKey()) {
  const s = get().items.find((x) => x.id === supplyId);
  return s ? level(s, buysOf(get().purchases, supplyId), today) : null;
}
