import { cityOfZone, zoneOf } from '@/features/squad/zones';
import { activeTz, addDays, atMin, daysInMonth, minOf, parseDay, weekday, type Day, type Ms } from '@/lib/time';
import { formatTime } from '@/lib/format';
import { sunriseAt, tithiAtMs, type Place, type TithiFn } from './lunar';
import type { FastBasis, FastDate, FastRule, Have } from './store';

export const HAVE_LABEL: Record<Have, string> = { Fruit: 'Fruit and water', Water: 'Water only', 'No water': 'No food or water' };

/** The food line of a rule: its own meal text, else the one for what the user has. */
export const fastSub = (r: Pick<FastRule, 'meal' | 'have'>): string => r.meal ?? HAVE_LABEL[r.have];

const TITHI_NAMES: Record<number, string> = { 11: 'Ekadashi', 26: 'Ekadashi', 15: 'Purnima', 30: 'Amavasya' };
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** 'Every Ekadashi', 'Every Sunday' or 'Once'. */
export function repeatsLabel(b: FastBasis): string {
  if (b.type === 'date') return 'Once';
  if (b.type === 'weekday') return `Every ${WEEKDAYS[b.day] ?? 'week'}`;
  return `Every ${TITHI_NAMES[b.tithis[0] ?? 0] ?? 'moon day'}`;
}

/** Computed (moon based) dates need the user's confirm. Weekday and one off dates do not. */
export const needsConfirm = (b: FastBasis): boolean => b.type === 'tithi';

/** The place a fast is worked out for: the zone the phone follows, with its city and coordinates. */
export function placeFor(tz: string = activeTz()): Place {
  const z = zoneOf(tz);
  if (z) return { city: z.city, lat: z.lat, lng: z.lng, tz };
  // A zone the bundled list lacks: use the zone's own noon for longitude and a mid latitude.
  const off = (atMin('2026-06-21', 720, 'UTC') - atMin('2026-06-21', 720, tz)) / 3600000;
  return { city: cityOfZone(tz), lat: 20, lng: -off * 15, tz };
}

/** 'sunrise about 6:42 am' text pieces for the note under the date card. */
export function sunriseNote(day: Day, place: Place): string {
  const t = formatTime(minOf(sunriseAt(day, place), place.tz));
  return `Worked out for ${place.city}, sunrise about ${t}. Check it against your panchang.`;
}

const cache = new Map<string, Day[]>();

/** Forget the cached dates. Tests call this. */
export const clearFastCache = (): void => cache.clear();

const pad = (n: number) => String(n).padStart(2, '0');
const dayOf = (y: number, m: number, d: number): Day => `${y}-${pad(m)}-${pad(d)}`;

/** The first moment the tithi is read each day: sunrise, or sunrise plus 12 hours for an evening fast. */
const primary = (day: Day, b: Extract<FastBasis, { type: 'tithi' }>, place: Place): Ms => sunriseAt(day, place) + (b.at === 'evening' ? 12 * 3600000 : 0);

/**
 * Computed dates of a rule inside one month (`m` is 1 to 12), before any move by the user.
 * A tithi counts on the first day whose reading falls in it. The tithi is read twice a day, at
 * `primary` and 12 hours later. One that shows up only in the second reading (it began after one
 * sunrise and ended before the next) goes to the day it begins.
 */
export function rawDatesInMonth(r: Pick<FastRule, 'id' | 'basis'>, y: number, m: number, place: Place = placeFor(), tithi: TithiFn = tithiAtMs): Day[] {
  const b = r.basis;
  if (b.type === 'date') {
    const d = parseDay(b.date);
    return d.y === y && d.m === m ? [b.date] : [];
  }
  const memo = tithi === tithiAtMs;
  const k = `${r.id}|${JSON.stringify(b)}|${place.tz}|${y}-${m}`;
  if (memo) {
    const hit = cache.get(k);
    if (hit) return hit;
  }
  const out: Day[] = [];
  const n = daysInMonth(y, m);
  for (let d = 1; d <= n; d++) {
    const day = dayOf(y, m, d);
    if (b.type === 'weekday') {
      if (weekday(day) === b.day) out.push(day);
      continue;
    }
    const a0 = tithi(primary(addDays(day, -1), b, place));
    const a1 = tithi(primary(day, b, place));
    const a2 = tithi(primary(addDays(day, 1), b, place));
    const mid = tithi(primary(day, b, place) + 12 * 3600000);
    const first = b.tithis.includes(a1) && a0 !== a1;
    const between = b.tithis.includes(mid) && a1 !== mid && a2 !== mid;
    if (first || between) out.push(day);
  }
  if (memo) cache.set(k, out);
  return out;
}

export type FastDay = { rule: FastRule; raw: Day; date: Day; confirmed: boolean; confirmedAt: Ms | null };

const touched = (dates: readonly FastDate[], ruleId: string, raw: Day): FastDate | undefined =>
  dates.find((d) => d.ruleId === ruleId && d.computed === raw && d.deletedAt === null);

/** Every live fast with its next day, soonest first. A rule with no coming day sorts last. */
export function upcomingFasts(rules: readonly FastRule[], dates: readonly FastDate[], today: Day, place: Place = placeFor(), tithi: TithiFn = tithiAtMs): { rule: FastRule; next: FastDay | null }[] {
  return rules.filter((r) => r.deletedAt === null)
    .map((rule) => ({ rule, next: nextFastDays(rule, dates, today, 1, place, tithi)[0] ?? null }))
    .sort((a, b) => (a.next?.date ?? '9999') < (b.next?.date ?? '9999') ? -1 : (a.next?.date ?? '9999') > (b.next?.date ?? '9999') ? 1 : a.rule.name.localeCompare(b.rule.name));
}

/** The fast days of a rule whose final date falls in the month, after the user's moves. */
export function fastDaysInMonth(r: FastRule, dates: readonly FastDate[], y: number, m: number, place: Place = placeFor(), tithi: TithiFn = tithiAtMs): FastDay[] {
  // The three month window: last month, this month, next month, once each.
  const seen = new Set<string>();
  const raws = [
    ...(m === 1 ? [{ y: y - 1, m: 12 }] : [{ y, m: m - 1 }]),
    { y, m },
    ...(m === 12 ? [{ y: y + 1, m: 1 }] : [{ y, m: m + 1 }]),
  ].flatMap((w) => rawDatesInMonth(r, w.y, w.m, place, tithi)).filter((d) => (seen.has(d) ? false : (seen.add(d), true)));
  return raws
    .map((raw) => {
      const t = touched(dates, r.id, raw);
      const date = t?.date ?? raw;
      return { rule: r, raw, date, confirmed: !needsConfirm(r.basis) || !!t?.confirmedAt, confirmedAt: t?.confirmedAt ?? null };
    })
    .filter((f) => {
      const p = parseDay(f.date);
      return p.y === y && p.m === m;
    })
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** The next `count` fast days of a rule from `from` on (looks 14 months ahead). */
export function nextFastDays(r: FastRule, dates: readonly FastDate[], from: Day, count: number, place: Place = placeFor(), tithi: TithiFn = tithiAtMs): FastDay[] {
  const out: FastDay[] = [];
  const start = parseDay(from);
  for (let k = 0; k < 14 && out.length < count; k++) {
    const idx = start.m - 1 + k;
    const y = start.y + Math.floor(idx / 12);
    const m = (idx % 12) + 1;
    for (const f of fastDaysInMonth(r, dates, y, m, place, tithi)) if (f.date >= from && !out.some((o) => o.raw === f.raw)) out.push(f);
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, count);
}

/** The fast day that matches a `raw` computed date (or the next one when `raw` is empty). */
export function fastDayFor(r: FastRule, dates: readonly FastDate[], raw: Day | undefined, today: Day, place: Place = placeFor()): FastDay | null {
  if (raw) {
    const t = touched(dates, r.id, raw);
    return { rule: r, raw, date: t?.date ?? raw, confirmed: !needsConfirm(r.basis) || !!t?.confirmedAt, confirmedAt: t?.confirmedAt ?? null };
  }
  return nextFastDays(r, dates, today, 1, place)[0] ?? null;
}
