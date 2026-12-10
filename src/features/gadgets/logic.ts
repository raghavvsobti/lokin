import { sumMoney, type Money } from '@/lib/format';
import { live } from '@/lib/record';
import { addMonths, diffDays, type Day } from '@/lib/time';
import { gadgetTitle, type Gadget } from './store';

/** Warranties show under Heads up from this many days before they end, to this many days after. */
export const WARRANTY_AHEAD = 90;
export const WARRANTY_AFTER = 30;
/** A gadget bought this long ago no longer nags about its bill. */
export const BILL_WINDOW = 365;

export type HeadsUp =
  | { kind: 'warranty'; gadget: Gadget; name: string; until: Day; inDays: number }
  | { kind: 'bill'; gadget: Gadget; name: string };

/** Newest bought first, then by name. */
export const byNewest = (a: Gadget, b: Gadget): number => (a.boughtOn < b.boughtOn ? 1 : a.boughtOn > b.boughtOn ? -1 : a.name.localeCompare(b.name));

/**
 * Gadgets that need a look: warranties ending soon or just ended (soonest first), then gadgets
 * bought in the last year that have no bill and were not marked "not needed".
 */
export function headsUp(gadgets: readonly Gadget[], today: Day): HeadsUp[] {
  const mine = live(gadgets);
  const warranties = mine
    .filter((g) => g.warrantyUntil)
    .map((g) => ({ g, inDays: diffDays(today, g.warrantyUntil as Day) }))
    .filter((x) => x.inDays <= WARRANTY_AHEAD && x.inDays >= -WARRANTY_AFTER)
    .sort((a, b) => a.inDays - b.inDays)
    .map((x): HeadsUp => ({ kind: 'warranty', gadget: x.g, name: gadgetTitle(x.g), until: x.g.warrantyUntil as Day, inDays: x.inDays }));
  const bills = mine
    .filter((g) => !g.bill && !g.billDismissed && diffDays(g.boughtOn, today) >= 0 && diffDays(g.boughtOn, today) <= BILL_WINDOW)
    .sort(byNewest)
    .map((g): HeadsUp => ({ kind: 'bill', gadget: g, name: gadgetTitle(g) }));
  return [...warranties, ...bills];
}

/** What was paid, one total per currency. Gadgets with no price count for nothing. */
export function totals(gadgets: readonly Gadget[]): Money[] {
  return sumMoney(live(gadgets).flatMap((g) => (g.price ? [g.price] : [])));
}

/** The header line: `No gadgets yet`, `1 gadget`, `6 gadgets`. */
export function countLine(n: number): string {
  return n === 0 ? 'No gadgets yet' : n === 1 ? '1 gadget' : `${n} gadgets`;
}

/** One year after a day. 29 Feb moves to 28 Feb. */
export const plusYear = (d: Day): Day => addMonths(d, 12);
