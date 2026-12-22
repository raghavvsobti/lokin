import type { Day } from '@/lib/time';

/** Tokens used on one day with one model. `in` is what was sent, `out` what came back, thinking included. */
export type Spend = { day: Day; model: string; in: number; out: number; calls: number };

export const SPEND_DAYS = 400;

/**
 * List prices in US dollars for a million tokens, by the start of the model's name. Only models
 * whose price is known are here: for the rest the screen shows tokens and no money. An estimate:
 * the bill from the service is the real number.
 */
const PRICES: readonly [string, number, number][] = [
  ['claude-fable-5-2', 8, 40],
  ['claude-opus-5-6', 4, 20],
  ['claude-sonnet-5-6', 2, 10],
  ['claude-haiku-5-5', 0.1, 0.5],
  ['gemini-3.8-flash', 0.75, 3.75],
];

export const priceOf = (model: string): { in: number; out: number } | null => {
  const p = PRICES.find(([name]) => model.startsWith(name));
  return p ? { in: p[1], out: p[2] } : null;
};

/** One more answer on the tally. Days older than `SPEND_DAYS` back fall off. */
export function addSpend(list: readonly Spend[], day: Day, model: string, tin: number, tout: number): Spend[] {
  const a = Math.max(0, Math.round(tin) || 0);
  const b = Math.max(0, Math.round(tout) || 0);
  const have = list.find((s) => s.day === day && s.model === model);
  const next = have ? list.map((s) => (s === have ? { ...s, in: s.in + a, out: s.out + b, calls: s.calls + 1 } : s)) : [...list, { day, model, in: a, out: b, calls: 1 }];
  const days = [...new Set(next.map((s) => s.day))].sort();
  const cut = days.length > SPEND_DAYS ? days[days.length - SPEND_DAYS]! : '';
  return next.filter((s) => s.day >= cut);
}

export type Total = { in: number; out: number; calls: number; /** Dollars for the part with a known price. */ usd: number; /** Tokens whose model has no known price. */ unpriced: number };

/** Everything from `from` on (a day, inclusive). */
export function total(list: readonly Spend[], from: Day = ''): Total {
  const t: Total = { in: 0, out: 0, calls: 0, usd: 0, unpriced: 0 };
  for (const s of list) {
    if (s.day < from) continue;
    t.in += s.in;
    t.out += s.out;
    t.calls += s.calls;
    const p = priceOf(s.model);
    if (p) t.usd += (s.in * p.in + s.out * p.out) / 1_000_000;
    else t.unpriced += s.in + s.out;
  }
  return t;
}

/** The same, one row for each model, biggest first. */
export function byModel(list: readonly Spend[], from: Day = ''): (Total & { model: string })[] {
  const models = [...new Set(list.filter((s) => s.day >= from).map((s) => s.model))];
  return models.map((model) => ({ model, ...total(list.filter((s) => s.model === model), from) })).sort((a, b) => b.in + b.out - (a.in + a.out));
}

/** `950`, `12.4k`, `1.2M`. */
export function tokens(n: number): string {
  if (n < 1000) return String(Math.round(n));
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 100_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(2)}M`;
}

/** `about $0.42`, `under $0.01`, or `no price known` when none of it could be priced. */
export function money(t: Total): string {
  if (t.usd === 0 && t.unpriced > 0) return 'no price known';
  const part = t.usd < 0.01 ? (t.usd === 0 ? '$0' : 'under $0.01') : `about $${t.usd.toFixed(2)}`;
  return t.unpriced > 0 ? `${part}, plus a model with no known price` : part;
}

/** `12.4k tokens, about $0.03`. */
export const spendLine = (t: Total): string => (t.calls === 0 ? 'Nothing yet' : `${tokens(t.in + t.out)} tokens, ${money(t)}`);
