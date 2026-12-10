import { count, formatDay, formatMoney, formatTime, parseMoney, plural, type Money } from '@/lib/format';
import { addDays, atMin, dayKey, minOf, type Day, type Min, type Ms } from '@/lib/time';

import { caffeine, comboKey, cupName, placeShort, type Cup, type CupSpec, type Drink, type Size, type SipsData, type Usual } from './store';

export { caffeine };

const live = <T extends { deletedAt: number | null }>(l: readonly T[]) => l.filter((r) => r.deletedAt === null);

/** Bar colour: orange above 75% of the limit, red above the limit. 300 is ok and 301 high at 400. */
export function level(mg: number, limit: number): 'ok' | 'high' | 'over' {
  if (mg > limit) return 'over';
  if (mg > limit * 0.75) return 'high';
  return 'ok';
}

export const cupsOn = (cups: readonly Cup[], day: Day): Cup[] => live(cups).filter((c) => dayKey(c.at) === day).sort((a, b) => a.at - b.at);
export const mgOn = (cups: readonly Cup[], day: Day): number => cupsOn(cups, day).reduce((n, c) => n + c.mg, 0);

export type Quick = { label: string; spec: Pick<CupSpec, 'drink' | 'size' | 'milk'> };
const DEFAULTS: Quick[] = [
  { label: 'Coffee', spec: { drink: 'Americano', size: 'Medium', milk: 'None' } },
  { label: 'Tea', spec: { drink: 'Black tea', size: 'Medium', milk: 'None' } },
  { label: 'Green tea', spec: { drink: 'Green tea', size: 'Medium', milk: 'None' } },
];

/** The three most logged combinations of drink, size and milk. Fewer than three fill with the defaults. */
export function quickSet(cups: readonly Cup[]): Quick[] {
  const tally = new Map<string, { n: number; last: number; q: Quick }>();
  for (const c of live(cups)) {
    const key = [c.drink, c.size, c.milk].join('|');
    const row = tally.get(key) ?? { n: 0, last: 0, q: { label: cupName(c.drink, c.milk), spec: { drink: c.drink, size: c.size, milk: c.milk } } };
    row.n += 1;
    row.last = Math.max(row.last, c.at);
    tally.set(key, row);
  }
  const top = [...tally.values()].sort((a, b) => b.n - a.n || b.last - a.last).slice(0, 3).map((r) => r.q);
  const have = new Set(top.map((q) => q.spec.drink));
  return [...top, ...DEFAULTS.filter((d) => !have.has(d.spec.drink))].slice(0, 3);
}

/** `3 pm`, `3:30 pm`. */
const shortTime = (m: Min): string => formatTime(m).replace(':00 ', ' ');

/** The hero line (GLOW Sips R3). Room never shows below 0. */
export function heroMessage(mg: number, limit: number, lastCup: Min, nowMin: Min): string {
  if (mg > limit) return 'Over your limit. Switch to water for today.';
  if (nowMin >= lastCup) return `Past ${shortTime(lastCup)}. Protect your sleep.`;
  return `Room for ${Math.max(0, limit - mg)} mg more. Last cup by ${shortTime(lastCup)}.`;
}

/** The second hero line when the day is close to the limit. */
export const closeLine = (mg: number, limit: number): string | null => (level(mg, limit) === 'high' ? 'Close to your limit.' : null);

/** Average cups a day over the 7 complete days before today, one decimal. Null with no cups in that week. */
export function avg7(cups: readonly Cup[], today: Day): number | null {
  let total = 0;
  for (let i = 1; i <= 7; i++) total += cupsOn(cups, addDays(today, -i)).length;
  return total === 0 ? null : Math.round((total / 7) * 10) / 10;
}

/** The chart's seven days, today last. */
export function chartDays(cups: readonly Cup[], today: Day, limit: number): { day: Day; cups: number; mg: number; level: 'ok' | 'high' | 'over'; label: string }[] {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => {
    const list = cupsOn(cups, day);
    const mg = list.reduce((n, c) => n + c.mg, 0);
    return { day, cups: list.length, mg, level: level(mg, limit), label: `${formatDay(day, 'weekday')} ${Number(day.slice(8))}. ${plural(list.length, 'cup')}. ${mg} mg` };
  });
}

/** The row sub of a usual: "Blue Tokai. Usually ₹290" from the last 3 prices there, or "Home. About 2 a day" from 14 days. */
export function usualNote(u: Pick<Usual, 'cup'>, cups: readonly Cup[], at: Ms): string {
  const key = comboKey(u.cup);
  const mine = live(cups).filter((c) => comboKey(c) === key).sort((a, b) => b.at - a.at);
  const place = placeShort(u.cup);
  const priced = mine.filter((c) => c.price).slice(0, 3);
  if (priced.length) {
    const avg = Math.round(priced.reduce((n, c) => n + (c.price?.minor ?? 0), 0) / priced.length);
    return `${place}. Usually ${formatMoney({ minor: avg, currency: priced[0].price!.currency })}`;
  }
  const recent = mine.filter((c) => at - c.at < 14 * 86_400_000).length;
  const perDay = Math.round((recent / 14) * 10) / 10;
  return perDay >= 0.5 ? `${place}. About ${count(perDay >= 1 ? Math.round(perDay) : perDay)} a day` : place;
}

/** The sub of one cup row: `Home. 7:40 am`. */
export const cupSub = (c: Cup, at: Ms): string => `${placeShort(c)}. ${at - c.at < 90_000 && at >= c.at ? 'Just now' : formatTime(minOf(c.at))}`;

/** How many times the same combination was logged, for the "save as a usual" prompt. */
export const timesLogged = (cups: readonly Cup[], spec: Pick<CupSpec, 'drink' | 'size' | 'milk' | 'place'>): number => live(cups).filter((c) => comboKey(c) === comboKey(spec)).length;

/** True when the combination was logged twice already, so the third log offers a usual. */
export const offerUsual = (cups: readonly Cup[], usuals: readonly Usual[], spec: CupSpec): boolean =>
  timesLogged(cups, spec) >= 2 && !live(usuals).some((u) => comboKey(u.cup) === comboKey(spec));

/** The ping 30 minutes before the last cup time. Null when it has passed, the limit is over, or no cup was logged today. */
export function planSip(d: Pick<SipsData, 'cups' | 'limitMg' | 'lastCup'>, at: Ms): { at: Ms; body: string } | null {
  const today = dayKey(at);
  const list = cupsOn(d.cups, today);
  if (list.length === 0) return null;
  const mg = list.reduce((n, c) => n + c.mg, 0);
  if (mg > d.limitMg) return null;
  const when = atMin(today, d.lastCup - 30);
  if (when <= at) return null;
  return { at: when, body: `Last cup in 30 minutes. ${plural(list.length, 'cup')}, ${mg} mg so far.` };
}

/** A drink and size for the live caffeine row. */
export const mgOf = (drink: Drink, size: Size): number => caffeine(drink, size);

/** The 5 most recent distinct cafe names. */
export function recentPlaces(cups: readonly Cup[]): string[] {
  const out: string[] = [];
  for (const c of [...live(cups)].sort((a, b) => b.at - a.at)) {
    const p = c.place.trim();
    if (c.where === 'Cafe' && p && !out.includes(p)) out.push(p);
    if (out.length === 5) break;
  }
  return out;
}

/** The earliest day a cup may be dated: 30 days back. */
export const earliestDay = (today: Day): Day => addDays(today, -30);

/** Checks a chosen day and time. Today's time must have happened. */
export function checkCupTime(day: Day, min: Min, at: Ms): { ok: true; at: Ms } | { ok: false; error: string } {
  const when = atMin(day, min);
  return when > at ? { ok: false, error: 'That time has not happened yet.' } : { ok: true, at: when };
}

/** The price field: a decimal in the locale's format, 0 to 100,000. Empty is no price. */
export function parsePrice(text: string, currency: string): { ok: true; value: Money | null } | { ok: false; error: string } {
  if (!text.trim()) return { ok: true, value: null };
  if (/^\s*-/.test(text)) return { ok: false, error: 'Price cannot be negative.' };
  const m = parseMoney(text, currency);
  if (!m) return { ok: false, error: 'Enter the price as a number.' };
  if (m.minor > 100_000 * 10 ** (fractionDigitsOf(currency))) return { ok: false, error: 'Price is too high.' };
  return { ok: true, value: m };
}
const fractionDigitsOf = (currency: string): number => {
  try { return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2; } catch { return 2; }
};

/** Words that mark a supply as coffee or tea. Supplies has no coffee kind, so the name decides. */
const BEANS = /\b(coffee|beans?|espresso|kaapi|decoction|tea|chai|matcha|green tea|tea leaves)\b/i;

/** How many low supplies are coffee or tea (the Sips beans row). Null when none are low. */
export function beansLow(low: readonly { name: string }[] | null): number | null {
  const n = (low ?? []).filter((s) => BEANS.test(s.name)).length;
  return n > 0 ? n : null;
}
