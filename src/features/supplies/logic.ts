/** Pure maths and wording for Refill radar. Nothing here reads a store or the clock. */
import { formatMoney, plural, sumMoney, type Money } from '@/lib/format';
import { live } from '@/lib/record';
import { addDays, diffDays, type Day } from '@/lib/time';
import { shortDay, span } from '@/features/care/util';
import type { Purchase, Supply } from './store';

/** Newest purchase first. Two buys on one day keep their order. */
export const newestFirst = (list: readonly Purchase[]): Purchase[] =>
  [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));

/** Live purchases of one supply, newest first. */
export const buysOf = (purchases: readonly Purchase[], supplyId: string): Purchase[] =>
  newestFirst(live(purchases).filter((p) => p.supplyId === supplyId));

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Days between buys: the median gap, ignoring gaps under 2 days. Null until two buys give a real gap. */
export function learnedPace(buys: readonly Purchase[]): number | null {
  const days = newestFirst(buys).map((b) => b.date);
  const gaps = days.slice(0, -1).map((d, i) => diffDays(days[i + 1], d)).filter((g) => g >= 2);
  return gaps.length ? median(gaps) : null;
}

export type Level = {
  /** False until there is a buy to count from. */
  known: boolean;
  last?: Purchase;
  daysLeft: number;
  /** 0 to 100, whole. */
  exact: number;
  /** Rounded to the nearest 5 for display. */
  pct: number;
  low: boolean;
  runsOut?: Day;
};

/** How much is left and when it runs out, from the last buy and how long one lasts. */
export function level(s: Pick<Supply, 'lastsDays' | 'remindAt'>, buys: readonly Purchase[], today: Day): Level {
  const last = newestFirst(buys)[0];
  if (!last) return { known: false, daysLeft: 0, exact: 0, pct: 0, low: false };
  const lasts = s.lastsDays >= 1 ? s.lastsDays : 0;
  const used = Math.max(0, diffDays(last.date, today));
  const daysLeft = Math.max(0, lasts - used);
  const exact = lasts ? Math.max(0, Math.min(100, Math.round((daysLeft / lasts) * 100))) : 0;
  return { known: true, last, daysLeft, exact, pct: Math.round(exact / 5) * 5, low: exact <= s.remindAt, runsOut: addDays(last.date, lasts) };
}

/** `About 4 days` or `Ran out`. */
export const leftLine = (l: Level): string => (l.daysLeft > 0 ? `About ${span(l.daysLeft)}` : 'Ran out');

/** `Bought 28 Nov. ₹180, 1 kg`, `Bought 28 Nov`, `Not bought yet`, or `Have it. Level unknown` for an item kept with no buy date. */
export function buyLine(last: Purchase | undefined, today: Day, stocked?: boolean): string {
  if (!last) return stocked ? 'Have it. Level unknown' : 'Not bought yet';
  const what = [last.price ? formatMoney(last.price) : '', last.size ?? ''].filter(Boolean).join(', ');
  return `Bought ${shortDay(last.date, today)}${what ? `. ${what}` : ''}`;
}

/** The right side of a row: days only with one buy, percent and days with two or more. */
export function levelLine(l: Level, buyCount: number, stocked?: boolean): string {
  if (!l.known) return stocked ? 'Level unknown' : 'Not bought yet';
  return buyCount >= 2 ? `${l.pct}% left. ${leftLine(l)}` : leftLine(l);
}

export type Trip = { store: string; date: Day; items: number; total: Money[] };

/** Buys at the same store on the same day, at least two, newest first. Nothing is stored. */
export function derivedTrips(purchases: readonly Purchase[]): Trip[] {
  const groups = new Map<string, Purchase[]>();
  for (const p of live(purchases)) {
    const store = p.store?.trim();
    if (!store) continue;
    const key = `${store.toLowerCase()}|${p.date}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()]
    .filter((g) => g.length >= 2)
    .map((g) => ({ store: g[0].store?.trim() ?? '', date: g[0].date, items: g.length, total: sumMoney(g.flatMap((p) => (p.price ? [p.price] : []))) }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** `Last: Lulu, 6 Dec. 3 items` */
export const tripLine = (t: Trip, today: Day): string => `Last: ${t.store}, ${shortDay(t.date, today)}. ${plural(t.items, 'item')}`;

/** The default time one buy lasts, by kind. A guess until two buys exist. */
export const DEFAULT_LASTS: Record<Supply['kind'], number> = { Groceries: 14, Perfume: 120, Deo: 60, Pooja: 30, Other: 30 };

/** Day a ping rings: when the item reaches its remind level, or the day the person asked to be reminded. */
export function pingDay(s: Pick<Supply, 'lastsDays' | 'remindAt' | 'reminder'> & { remindDay?: Day }, last: Purchase | undefined): Day | null {
  if (!last) return null;
  if (s.reminder && s.remindDay) return s.remindDay;
  return addDays(last.date, Math.round(s.lastsDays * (1 - s.remindAt / 100)));
}

/** Two repeats, two days apart, if the item is not bought. */
export const SNOOZE_DAYS = [0, 2, 4] as const;

export { shortDay };

/** Amount used in ping bodies. */
export const priceText = (m?: Money): string => (m ? formatMoney(m) : '');

