/**
 * One home for printing numbers, money, dates and names (D9). Copy stays English, while dates,
 * numbers and currency follow the device locale and the user's overrides in settings.
 * Hermes may lack parts of `Intl`, so every function that uses it has a plain English fallback.
 */
import { getCalendars, getLocales } from 'expo-localization';
import { useSettings } from './settings';
import { dayKey, diffDays, parseDay, weekday, type Day, type Min, type Ms, type Weekday } from './time';

/** An amount in integer minor units with an ISO 4217 code. */
export type Money = { minor: number; currency: string };
/** Distance unit, chosen per vehicle. */
export type DistanceUnit = 'km' | 'mi';
/** How the device and the user want numbers and dates written. */
export type LocalePrefs = {
  locale: string;
  region: string;
  currency: string;
  hour12: boolean;
  weekStart: Weekday;
  distanceUnit: DistanceUnit;
  decimal: string;
};

// --- locale --------------------------------------------------------------------------------

type Overrides = {
  timeFormat?: 'system' | '12h' | '24h';
  weekStart?: 'system' | 'mon' | 'sun';
  region?: string | null;
  currency?: string | null;
  distanceUnit?: 'system' | 'km' | 'mi';
};

const REGION_CURRENCY: Record<string, string> = {
  IN: 'INR', US: 'USD', GB: 'GBP', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', IE: 'EUR',
  JP: 'JPY', CA: 'CAD', AU: 'AUD', SG: 'SGD', AE: 'AED',
};

const intlHour12 = (locale: string): boolean => {
  try {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 ?? true;
  } catch {
    return true;
  }
};

const intlDecimal = (locale: string): string | null => {
  try {
    return new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === 'decimal')?.value ?? null;
  } catch {
    return null;
  }
};

/** Resolves device locale and the user's overrides. Reads settings every call, so it is always current. */
export function localePrefs(): LocalePrefs {
  const o = useSettings.getState() as Overrides;
  const dev = getLocales()[0];
  const cal = getCalendars()[0];
  const tagRegion = /^[a-z]{2,3}-(?:[A-Za-z]{4}-)?([A-Z]{2})$/.exec(dev.languageTag)?.[1];
  const deviceRegion = dev.regionCode ?? tagRegion ?? 'US';
  const region = o.region ?? deviceRegion;
  const locale = o.region && o.region !== deviceRegion ? `${dev.languageCode ?? 'en'}-${o.region}` : dev.languageTag;
  const currency = o.currency ?? (o.region && o.region !== deviceRegion ? REGION_CURRENCY[o.region] : undefined) ?? dev.currencyCode ?? 'USD';
  const hour12 = o.timeFormat === '12h' ? true : o.timeFormat === '24h' ? false : cal.uses24hourClock === null ? intlHour12(locale) : !cal.uses24hourClock;
  const weekStart: Weekday = o.weekStart === 'sun' ? 6 : o.weekStart === 'mon' ? 0 : cal.firstWeekday === null ? 0 : (((cal.firstWeekday - 2 + 7) % 7) as Weekday);
  const sys = dev.measurementSystem;
  const distanceUnit: DistanceUnit = o.distanceUnit === 'km' || o.distanceUnit === 'mi' ? o.distanceUnit : sys === 'us' || sys === 'uk' ? 'mi' : 'km';
  return { locale, region, currency, hour12, weekStart, distanceUnit, decimal: intlDecimal(locale) ?? dev.decimalSeparator ?? '.' };
}

// --- numbers -------------------------------------------------------------------------------

const numberFormats = new Map<string, Intl.NumberFormat>();
let numberFormatOwner: unknown = null;

/** A cached `Intl.NumberFormat`, or null when this runtime has none for these options. */
function numberFormat(locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat | null {
  if (numberFormatOwner !== Intl.NumberFormat) {
    numberFormats.clear(); // a replaced Intl (tests, polyfills) must not see formatters of the old one
    numberFormatOwner = Intl.NumberFormat;
  }
  const key = `${locale}|${JSON.stringify(opts)}`;
  const hit = numberFormats.get(key);
  if (hit) return hit;
  try {
    const made = new Intl.NumberFormat(locale, opts);
    numberFormats.set(key, made);
    return made;
  } catch {
    return null;
  }
}

const groupThousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** Plain spaces and a plain yen sign, so copy matches the artboards. */
const nbspToSpace = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ').replace(/\uffe5/g, '\u00a5');

/** `1234567` as `12,34,567` or `1.234.567` by locale. */
export function count(n: number): string {
  const fmt = numberFormat(localePrefs().locale, {});
  if (fmt) return nbspToSpace(fmt.format(n));
  const [int, frac] = Math.abs(n).toFixed(3).replace(/\.?0+$/, '').split('.');
  return `${n < 0 ? '-' : ''}${groupThousands(int)}${frac ? `.${frac}` : ''}`;
}

/** `plural(1, 'day')` is `1 day`, `plural(2, 'person', 'people')` is `2 people`. */
export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${count(n)} ${Math.abs(n) === 1 ? one : many}`;
}

/** A 0 to 1 ratio as a whole percent, `0.914` gives `91%`. */
export function percent(ratio: number): string {
  return `${Number.isFinite(ratio) ? Math.round(ratio * 100) : 0}%`;
}

/** Minutes as `7h 5m`, `45m` or `0m`. Whole hours read `2h`. */
export function duration(min: number): string {
  const total = Number.isFinite(min) ? Math.max(0, Math.round(min)) : 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Millilitres as litres rounded to 0.05, `1234` gives `1.25 L`. */
export function litres(ml: number): string {
  const hundredths = Number.isFinite(ml) && ml > 0 ? Math.round(ml / 50) * 5 : 0;
  const whole = Math.floor(hundredths / 100);
  const frac = String(hundredths % 100).padStart(2, '0').replace(/0$/, '');
  return `${whole}${frac && frac !== '0' ? localePrefs().decimal + frac : ''} L`;
}

// --- distance ------------------------------------------------------------------------------

const KM_PER_MILE = 1.609344;

/** Converts between kilometres and miles (1 mi is 1.609344 km). */
export function convertDistance(n: number, from: DistanceUnit, to: DistanceUnit): number {
  if (from === to) return n;
  return from === 'mi' ? n * KM_PER_MILE : n / KM_PER_MILE;
}

/** `6000, 'km'` gives `6,000 km`. Falls back to the plain unit when Intl has no unit style. */
export function formatDistance(n: number, unit: DistanceUnit): string {
  const fmt = numberFormat(localePrefs().locale, {
    style: 'unit', unit: unit === 'km' ? 'kilometer' : 'mile', unitDisplay: 'short', maximumFractionDigits: 1,
  });
  return fmt ? nbspToSpace(fmt.format(n)) : `${count(n)} ${unit}`;
}

// --- time of day ---------------------------------------------------------------------------

const pad2 = (n: number) => String(n).padStart(2, '0');

function clockParts(min: Min): { h: number; m: number } {
  const t = ((Math.round(min) % 1440) + 1440) % 1440;
  return { h: Math.floor(t / 60), m: t % 60 };
}

function is24(fmt: 'system' | '12h' | '24h'): boolean {
  return fmt === '24h' || (fmt === 'system' && !localePrefs().hour12);
}

/** `390` as `6:30 am` or `06:30`. Lower case am and pm match the artboards. */
export function formatTime(min: Min, fmt: 'system' | '12h' | '24h' = 'system'): string {
  const { h, m } = clockParts(min);
  if (is24(fmt)) return `${pad2(h)}:${pad2(m)}`;
  return `${h % 12 === 0 ? 12 : h % 12}:${pad2(m)} ${h < 12 ? 'am' : 'pm'}`;
}

/** `1320, 360` as `10 pm to 6 am` (whole hours drop `:00`) or `22:00 to 06:00`. */
export function formatTimeRange(from: Min, to: Min): string {
  const side = (min: Min) => {
    const text = formatTime(min);
    return is24('system') ? text : text.replace(':00 ', ' ');
  };
  return `${side(from)} to ${side(to)}`;
}

// --- days ----------------------------------------------------------------------------------

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DAY_OPTIONS: Record<'short' | 'long' | 'weekday' | 'monthYear', Intl.DateTimeFormatOptions> = {
  short: { day: 'numeric', month: 'short' },
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  weekday: { weekday: 'short' },
  monthYear: { month: 'long', year: 'numeric' },
};

/** A day as `8 Dec`, `Tuesday, 8 December`, `Tue` or `December 2026`. */
export function formatDay(d: Day, style: 'short' | 'long' | 'weekday' | 'monthYear'): string {
  const { y, m, d: dd } = parseDay(d);
  try {
    const at = new Date(0);
    at.setUTCFullYear(y, m - 1, dd);
    return new Intl.DateTimeFormat(localePrefs().locale, { ...DAY_OPTIONS[style], timeZone: 'UTC' }).format(at);
  } catch {
    const month = MONTHS[m - 1];
    const dow = WEEKDAYS[weekday(d)];
    if (style === 'short') return `${dd} ${month.slice(0, 3)}`;
    if (style === 'long') return `${dow}, ${dd} ${month}`;
    return style === 'weekday' ? dow.slice(0, 3) : `${month} ${y}`;
  }
}

/** `Today`, `Yesterday`, `Tomorrow`, `in 3 days`, `3 days ago`, then a short date beyond a week. */
export function relDay(d: Day, today: Day): string {
  const diff = diffDays(today, d);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  if (Math.abs(diff) > 6) return formatDay(d, 'short');
  return diff > 0 ? `in ${plural(diff, 'day')}` : `${plural(-diff, 'day')} ago`;
}

/** `just now`, `5 min ago`, `2 hours ago`, `3 days ago`, then a short date after 30 days. */
export function ago(at: Ms, nowMs: Ms): string {
  const secs = (nowMs - at) / 1000;
  if (Math.abs(secs) < 45) return 'just now';
  if (secs < 0) return formatDay(dayKey(at), 'short');
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${Math.max(1, mins)} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${plural(hours, 'hour')} ago`;
  const days = Math.floor(hours / 24);
  return days < 30 ? `${plural(days, 'day')} ago` : formatDay(dayKey(at), 'short');
}

// --- money ---------------------------------------------------------------------------------

const FRACTION_FALLBACK: Record<string, number> = {
  JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, UGX: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3,
};
const SYMBOL_FALLBACK: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', JPY: '¥' };

/** Digits after the decimal point for a currency: JPY 0, INR 2, KWD 3. */
export function fractionDigits(currency: string): number {
  const code = currency.toUpperCase();
  const fmt = numberFormat('en-US', { style: 'currency', currency: code });
  if (fmt) return fmt.resolvedOptions().maximumFractionDigits ?? 2;
  return FRACTION_FALLBACK[code] ?? 2;
}

/** Major units to `Money`, without float error (`1.005` USD is 101 minor). */
export function money(amount: number, currency: string): Money {
  const scaled = Math.abs(amount) * 10 ** fractionDigits(currency);
  const minor = Math.round(Number(scaled.toPrecision(15)));
  return { minor: amount < 0 ? -minor : minor, currency };
}

/** `₹2,450`, `$24.50`. Whole amounts drop the zeros unless `keepZeros` is set. */
export function formatMoney(m: Money, opts: { keepZeros?: boolean } = {}): string {
  const digits = fractionDigits(m.currency);
  const scale = 10 ** digits;
  const whole = m.minor % scale === 0 && !opts.keepZeros;
  const fmt = numberFormat(localePrefs().locale, {
    style: 'currency', currency: m.currency,
    minimumFractionDigits: whole ? 0 : digits, maximumFractionDigits: digits,
  });
  if (fmt) return nbspToSpace(fmt.format(m.minor / scale));
  const abs = Math.abs(m.minor);
  const frac = whole ? '' : `.${String(abs % scale).padStart(digits, '0')}`;
  const symbol = SYMBOL_FALLBACK[m.currency] ?? `${m.currency} `;
  return `${m.minor < 0 ? '-' : ''}${symbol}${groupThousands(String(Math.floor(abs / scale)))}${digits > 0 ? frac : ''}`;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reads what a person typed (`₹1,234.50`, `1.234,5` in de-DE). Null when it is not an amount of that currency. */
export function parseMoney(text: string, currency: string): Money | null {
  const dec = localePrefs().decimal;
  const grp = dec === ',' ? '.' : ',';
  const prefix = /^[^\d.,]*/.exec(text)?.[0] ?? '';
  const body = text.slice(prefix.length).replace(/[^\d]+$/, '').replace(/[\s\u00a0\u202f]/g, '');
  const m = new RegExp(`^(\\d{1,3}(?:${escapeRe(grp)}\\d{2,3})*|\\d*)(?:${escapeRe(dec)}(\\d+))?$`).exec(body);
  if (!m || (m[1] === '' && !m[2])) return null;
  const digits = fractionDigits(currency);
  const frac = m[2] ?? '';
  if (frac.length > digits) return null;
  const minor = Number(m[1].split(grp).join('') || '0') * 10 ** digits + Number(frac.padEnd(digits, '0') || '0');
  return { minor: /[-\u2212]/.test(prefix) ? -minor : minor, currency };
}

/** One total per currency, sorted by currency code. */
export function sumMoney(list: readonly Money[]): Money[] {
  const totals = new Map<string, number>();
  for (const m of list) totals.set(m.currency, (totals.get(m.currency) ?? 0) + m.minor);
  return [...totals].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([currency, minor]) => ({ minor, currency }));
}

// --- names ---------------------------------------------------------------------------------

/** `Asha` as `Asha's`, `Charles` as `Charles'`. */
export function possessive(name: string): string {
  const n = name.trim();
  if (!n) return '';
  return /s$/i.test(n) ? `${n}'` : `${n}'s`;
}

const isMark = (cp: number) =>
  (cp >= 0x300 && cp <= 0x36f) || (cp >= 0x1ab0 && cp <= 0x1aff) || (cp >= 0x1dc0 && cp <= 0x1dff) ||
  (cp >= 0x20d0 && cp <= 0x20ff) || (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0x1f3fb && cp <= 0x1f3ff) ||
  (cp >= 0xe0020 && cp <= 0xe007f);
const isRegional = (cp: number) => cp >= 0x1f1e6 && cp <= 0x1f1ff;

/** First user perceived character. Uses `Intl.Segmenter` when present, else joins marks, ZWJ runs and flags. */
function firstGrapheme(text: string): string {
  const Segmenter = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Segmenter) {
    for (const part of new Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) return part.segment;
  }
  const cps = Array.from(text);
  let out = cps[0] ?? '';
  let i = 1;
  if (isRegional(out.codePointAt(0) ?? 0) && cps[1] && isRegional(cps[1].codePointAt(0) ?? 0)) out += cps[i++];
  while (i < cps.length) {
    const cp = cps[i].codePointAt(0) ?? 0;
    if (isMark(cp)) out += cps[i++];
    else if (cp === 0x200d && cps[i + 1]) out += cps[i++] + cps[i++];
    else break;
  }
  return out;
}

/** The first character of a name in upper case, null for an empty name. */
export function initialOf(name: string): string | null {
  const t = name.trim();
  return t ? firstGrapheme(t).toUpperCase() : null;
}

/** `Maya`, `Maya and Sam`, `Maya and 2 more`. `show` is how many slots fit, the "more" counts as one. */
export function joinNames(names: readonly string[], show = 2): string {
  const slots = Math.max(2, show);
  if (names.length <= slots) {
    return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }
  return `${names.slice(0, slots - 1).join(', ')} and ${names.length - slots + 1} more`;
}

