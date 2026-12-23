/** Pure vault rules: expiry wording, reminder dates, routes, the plain list. */
import { diffDays, addDays, addMonths, dayKey, type Day, type Min, type Ms } from '@/lib/time';
import { formatDay, localePrefs } from '@/lib/format';
import type { DocType, RemindKey, VaultDoc } from './types';

/** Days counted as soon: shown in bold and under Handle this. */
export const SOON_DAYS = 30;
/** Reminders ring at 9:00 local. */
export const REMIND_MIN: Min = 9 * 60;

export const REMIND_LABEL: Record<RemindKey, string> = {
  '1d': '1 day before',
  '1w': '1 week before',
  '1m': '1 month before',
  '3m': '3 months before',
  '6m': '6 months before',
};

/**
 * What Stash may call a document while the vault is locked and names are off. The type already sits in the
 * plain index (never the name, number or file), so this says no more than the index does.
 */
export const DOC_KIND: Record<DocType, string> = { ID: 'ID document', Ticket: 'Ticket', Insurance: 'Insurance', Bill: 'Bill' };

/** The choices a type offers. Tickets also get the short ones. */
export const remindChoices = (type: DocType): RemindKey[] => (type === 'Ticket' ? ['1d', '1w', '1m', '3m', '6m'] : ['1m', '3m', '6m']);

/** ID 6 months, Insurance and Bill 1 month, Ticket 1 day. */
export const defaultRemind = (type: DocType): RemindKey => (type === 'ID' ? '6m' : type === 'Ticket' ? '1d' : '1m');

function monthName(day: Day): string {
  const [y, m] = day.split('-').map(Number);
  try {
    const at = new Date(0);
    at.setUTCFullYear(y, m - 1, 1);
    return new Intl.DateTimeFormat(localePrefs().locale, { month: 'long', timeZone: 'UTC' }).format(at);
  } catch {
    return formatDay(day, 'monthYear').replace(/\s*\d+$/, '');
  }
}

type Dated = { type: DocType; expires: Day | null };

/** Whole calendar days until the date. Negative once past. Null with no date. */
export const daysLeft = (d: Dated, today: Day): number | null => (d.expires ? diffDays(today, d.expires) : null);

/** `18 days left`, `Today`, `Until 2031`, `Renews in March`, `Expired`. Empty with no date. */
export function expiryText(d: Dated, today: Day = dayKey()): string {
  const n = daysLeft(d, today);
  if (n === null || !d.expires) return '';
  if (n < 0) return 'Expired';
  if (n === 0) return 'Today';
  if (n <= SOON_DAYS) return n === 1 ? '1 day left' : `${n} days left`;
  if (d.type === 'Insurance' || d.type === 'Bill') return `Renews in ${monthName(d.expires)}`;
  return `Until ${d.expires.slice(0, 4)}`;
}

/** Past dates and dates within 30 days. */
export const isSoon = (d: Dated, today: Day = dayKey()): boolean => {
  const n = daysLeft(d, today);
  return n !== null && n >= 0 && n <= SOON_DAYS;
};

export const isExpired = (d: Dated, today: Day = dayKey()): boolean => {
  const n = daysLeft(d, today);
  return n !== null && n < 0;
};

function back(expires: Day, remind: RemindKey): Day {
  if (remind === '1d') return addDays(expires, -1);
  if (remind === '1w') return addDays(expires, -7);
  return addMonths(expires, -Number(remind[0]));
}

/**
 * The day the reminder rings, and whether it had to move. A reminder date already past becomes tomorrow
 * when the date itself is still ahead. Null when the date is today or past, so nothing is scheduled.
 */
export function reminderDate(expires: Day | null, remind: RemindKey, today: Day, nowMin: Min = 0): { day: Day; tooClose: boolean } | null {
  if (!expires || diffDays(today, expires) <= 0) return null;
  const day = back(expires, remind);
  if (day > today || (day === today && nowMin < REMIND_MIN)) return { day, tooClose: false };
  const tomorrow = addDays(today, 1);
  return tomorrow <= expires ? { day: tomorrow, tooClose: true } : null;
}

/** The next ticket with a route that has not passed, soonest first. */
export function nextTicket<T extends Pick<VaultDoc, 'type' | 'route' | 'expires' | 'time'>>(docs: readonly T[], today: Day = dayKey()): T | undefined {
  return docs
    .filter((d) => d.type === 'Ticket' && d.route && d.expires && d.expires >= today)
    .sort((a, b) => (a.expires! === b.expires! ? (a.time ?? 0) - (b.time ?? 0) : a.expires! < b.expires! ? -1 : 1))[0];
}

/** Airport codes on the ticket card. Unknown codes show the code alone. */
export const CITY: Record<string, string> = {
  DEL: 'Delhi', BOM: 'Mumbai', BLR: 'Bengaluru', MAA: 'Chennai', CCU: 'Kolkata', HYD: 'Hyderabad', GOI: 'Goa', PNQ: 'Pune', AMD: 'Ahmedabad', JAI: 'Jaipur', COK: 'Kochi', LKO: 'Lucknow', IXC: 'Chandigarh', ATQ: 'Amritsar', SXR: 'Srinagar', DXB: 'Dubai', LHR: 'London', SIN: 'Singapore', JFK: 'New York', BER: 'Berlin', CDG: 'Paris', AMS: 'Amsterdam', FRA: 'Frankfurt', LAX: 'Los Angeles', SFO: 'San Francisco', SYD: 'Sydney', NRT: 'Tokyo', HND: 'Tokyo', HKG: 'Hong Kong', BKK: 'Bangkok', DOH: 'Doha', IST: 'Istanbul', MAD: 'Madrid', FCO: 'Rome', ZRH: 'Zurich', YYZ: 'Toronto', ORD: 'Chicago', ATL: 'Atlanta', MEL: 'Melbourne',
};

/** `DEL to BOM`, `DEL-BOM` or `del bom flight` as a route. */
export function parseRoute(name: string): { from: string; to: string } | null {
  const m = name.toUpperCase().match(/\b([A-Z]{3})\b\s*(?:TO|-|>|→|\s)\s*\b([A-Z]{3})\b/);
  return m ? { from: m[1], to: m[2] } : null;
}

/** True when the name looks like a car paper. Used only until the Car paper pill is approved. */
export const looksLikeCar = (name: string): boolean => /\b(car|puc|rc|vehicle)\b/i.test(name);

/** `Never`, `Today`, `6 days ago`. */
export function backupText(lastBackup: Ms | null, at: Ms): string {
  if (lastBackup === null) return 'Never';
  const n = diffDays(dayKey(lastBackup), dayKey(at));
  if (n <= 0) return 'Today';
  return n === 1 ? '1 day ago' : `${n} days ago`;
}

/** Whole days since the last backup, null when never. */
export const backupAgeDays = (lastBackup: Ms | null, at: Ms): number | null => (lastBackup === null ? null : Math.max(0, diffDays(dayKey(lastBackup), dayKey(at))));

/** The plain list. Names, types and dates only: no files, no numbers. It never counts as a backup. */
export function vaultText(docs: readonly Pick<VaultDoc, 'name' | 'type' | 'expires'>[], today: Day = dayKey()): string {
  return ['Betterish vault list. No files in here.', ...docs.map((d) => `- ${d.name} (${d.type})${d.expires ? `: ${expiryText(d, today)}` : ''}`)].join('\n');
}

/** Sort for the list: soon first, then by date, then no date. */
export function sortDocs<T extends Dated & { name?: string }>(docs: readonly T[], today: Day): T[] {
  const rank = (d: T) => (d.expires ? (isSoon(d, today) || isExpired(d, today) ? 0 : 1) : 2);
  return [...docs].sort((a, b) => rank(a) - rank(b) || (a.expires ?? '').localeCompare(b.expires ?? '') || (a.name ?? '').localeCompare(b.name ?? ''));
}
