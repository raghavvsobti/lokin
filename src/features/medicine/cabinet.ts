/**
 * The Med kit as a cabinet of up to a few hundred medicines: search, filters, order and sections.
 * Pure: it only reads what the user typed. It never adds a use, a dose or a match of its own (HS-1, HS-8).
 */
import { fold, tokens, tokenScore } from '@/features/search/logic';
import type { Day } from '@/lib/time';

import { courseEnded, daysLeft, expiresLine, expiryText, isExpired, purposeAfterFor, sectionOf } from './logic';
import type { Med } from './store';

/* ---------- uses, in the user's own words ---------- */

/** Short forms that stay in capitals when the rest of a shouted line is made quiet. */
const SHORT = new Set(['ORS', 'UTI', 'IBS', 'BP', 'TB', 'GERD', 'COPD', 'ADHD', 'PCOS']);

/** `FEVER, HANGOVER` reads `fever, hangover`. Only how it is shown: the saved text stays as typed. */
export function quietCaps(t: string): string {
  const shouted = !/\p{Ll}/u.test(t) && /\p{Lu}{4,}/u.test(t);
  return t.replace(/[\p{L}\p{N}]+/gu, (w) => {
    if (/\p{N}/u.test(w) || w !== w.toUpperCase() || SHORT.has(w)) return w;
    return w.length >= 4 || shouted ? w.toLowerCase() : w;
  });
}

/** The purpose as it sits after "For". */
export const purposeText = (purpose: string): string => purposeAfterFor(quietCaps(purpose.trim()));

export type Use = { key: string; label: string; n: number };

/** The separate uses in one purpose line: `Fever and pain` is fever, and pain. */
export function usesOf(purpose: string): { key: string; label: string }[] {
  const seen = new Set<string>();
  const out: { key: string; label: string }[] = [];
  for (const part of quietCaps(purpose).split(/[,;/&+\n]|\sand\s/iu)) {
    const label = part.trim().replace(/^for\s+/i, '').replace(/[.\s]+$/, '');
    const key = fold(label);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({ key, label: label.charAt(0).toUpperCase() + label.slice(1) });
  }
  return out;
}

/** Every use in the cabinet with how many medicines carry it. Most common first, then A to Z. */
export function allUses(meds: readonly Med[]): Use[] {
  const by = new Map<string, Use>();
  for (const m of meds) {
    for (const u of usesOf(m.purpose)) {
      const was = by.get(u.key);
      if (was) was.n += 1;
      else by.set(u.key, { ...u, n: 1 });
    }
  }
  return [...by.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

/* ---------- filters ---------- */

export const FLAGS = [
  { key: 'expired', label: 'Expired' },
  { key: 'soon', label: 'Expiring soon' },
  { key: 'low', label: 'Running low' },
  { key: 'ended', label: 'Course ended' },
  { key: 'remind', label: 'With reminders' },
  { key: 'undated', label: 'No date' },
] as const;
export type Flag = (typeof FLAGS)[number]['key'];

/** A medicine can carry several flags: an expired one can be running low too. */
export function hasFlag(m: Med, flag: Flag, today: Day): boolean {
  const d = daysLeft(m, today);
  switch (flag) {
    case 'expired': return d !== null && d < 0;
    case 'soon': return d !== null && d >= 0 && d <= 30;
    case 'low': return m.stock !== null && m.stock <= m.lowMark;
    case 'ended': return courseEnded(m, today);
    case 'remind': return m.remindTimes.length > 0;
    case 'undated': return !m.expiry;
  }
}

/** The filters worth showing: the ones at least one medicine answers to. */
export const flagCounts = (meds: readonly Med[], today: Day): { key: Flag; label: string; n: number }[] =>
  FLAGS.map((f) => ({ ...f, n: meds.filter((m) => hasFlag(m, f.key, today)).length })).filter((f) => f.n > 0);

/* ---------- order ---------- */

export const SORTS = [
  { key: 'attention', label: 'What needs you first' },
  { key: 'name', label: 'Name, A to Z' },
  { key: 'expiry', label: 'Expiry, soonest first' },
  { key: 'added', label: 'Newest first' },
] as const;
export type Sort = (typeof SORTS)[number]['key'];

const byName = (a: Med, b: Med): number => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });
/** Soonest first. No date goes last. */
const byExpiry = (a: Med, b: Med): number => (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999') || byName(a, b);

function sorted(meds: readonly Med[], sort: Exclude<Sort, 'attention'>): Med[] {
  const list = [...meds];
  if (sort === 'name') return list.sort(byName);
  if (sort === 'expiry') return list.sort(byExpiry);
  return list.sort((a, b) => b.createdAt - a.createdAt || byName(a, b));
}

/* ---------- search ---------- */

/** What a search looks in, best first. */
const WEIGHT = { name: 1, use: 0.6, ingredient: 0.5, note: 0.3 } as const;

/** How well a medicine answers a query: every word has to be somewhere. 0 is no match. */
export function searchScore(m: Med, q: string): number {
  const words = tokens(q);
  if (!words.length) return 0;
  const name = fold(m.name);
  const fields: [string, number][] = [
    [name, WEIGHT.name], [fold(m.purpose), WEIGHT.use], [fold(m.ingredients.join(', ')), WEIGHT.ingredient], [fold(`${m.symptoms.join(' ')} ${m.when}`), WEIGHT.note],
  ];
  let total = 0;
  for (const w of words) {
    const best = Math.max(...fields.map(([text, k]) => tokenScore(text, w) * k));
    if (best === 0) return 0;
    total += best;
  }
  return name === words.join(' ') ? total * 2 : total;
}

/** The ingredient that made a medicine match when its name and use did not, so a result never looks random. */
export function matchedIngredient(m: Med, q: string): string | null {
  const words = tokens(q);
  const open = `${fold(m.name)} ${fold(m.purpose)}`;
  const hidden = words.filter((w) => !open.includes(w));
  return hidden.length ? m.ingredients.find((i) => hidden.some((w) => fold(i).includes(w))) ?? null : null;
}

/* ---------- the list ---------- */

export type Query = { q: string; use: string | null; flag: Flag | null; sort: Sort };
export type Block = { key: 'replace' | 'low' | 'fine' | 'all'; title: string | null; meds: Med[] };

/** True when the list shows part of the cabinet. */
export const isNarrowed = (v: Query): boolean => !!v.q.trim() || v.use !== null || v.flag !== null;

/**
 * The cabinet in blocks. With nothing typed or picked it is the three sections of GLOW Medicine R2.
 * Narrowed, or in another order, it is one block. Under a search or a use, expired ones go last.
 */
export function blocks(meds: readonly Med[], v: Query, today: Day): Block[] {
  const q = v.q.trim();
  const rows = meds.filter((m) => (!v.flag || hasFlag(m, v.flag, today)) && (!v.use || usesOf(m.purpose).some((u) => u.key === v.use)));
  const one = (list: Med[]): Block[] => (list.length ? [{ key: 'all', title: null, meds: list }] : []);
  const oldLast = (a: Med, b: Med): number => Number(isExpired(a, today)) - Number(isExpired(b, today));
  if (q) {
    return one(rows.map((m) => ({ m, s: searchScore(m, q) })).filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s || oldLast(a.m, b.m) || byName(a.m, b.m)).map((r) => r.m));
  }
  if (v.sort !== 'attention') return one(sorted(rows, v.sort));
  if (v.use) return one(rows.sort((a, b) => oldLast(a, b) || byName(a, b)));
  if (v.flag) return one(sorted(rows, v.flag === 'expired' || v.flag === 'soon' ? 'expiry' : 'name'));
  // Never words that read as advice to take an old medicine. A finished course can sit here with its date still good.
  const over = rows.some((m) => courseEnded(m, today) && (daysLeft(m, today) ?? 99) > 30);
  const of = (s: 'replace' | 'low' | 'fine') => rows.filter((m) => sectionOf(m, today) === s);
  return ([
    { key: 'replace', title: over ? 'Expired, expiring or course over' : 'Expired or expiring', meds: of('replace').sort(byExpiry) },
    { key: 'low', title: 'Running low', meds: of('low').sort(byName) },
    { key: 'fine', title: 'In date', meds: of('fine').sort(byName) },
  ] satisfies Block[]).filter((b) => b.meds.length > 0);
}

/** How many rows a "needs you" section shows before "Show all". One over is shown, not hidden behind a button. */
export const SECTION_PEEK = 4;
export const peek = (b: Block, open: boolean): { shown: Med[]; more: number } =>
  open || (b.key !== 'replace' && b.key !== 'low') || b.meds.length <= SECTION_PEEK + 1
    ? { shown: b.meds, more: 0 }
    : { shown: b.meds.slice(0, SECTION_PEEK), more: b.meds.length - SECTION_PEEK };

/** What a screen reader says for the value on the right (GLOW Medicine R8). */
export function spokenExpiry(m: Med, today: Day): string {
  const d = daysLeft(m, today);
  if (d === null) return 'No expiry date';
  return d <= 30 ? expiresLine(m, today) : `Expires ${expiryText(m)}`;
}

/** A live medicine already saved under this name, for the line under the name on Add. */
export function sameName(meds: readonly Med[], name: string, exceptId?: string): Med | null {
  const key = fold(name.trim());
  return key ? meds.find((m) => m.deletedAt === null && m.id !== exceptId && fold(m.name.trim()) === key) ?? null : null;
}
