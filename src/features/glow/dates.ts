/** Small date helpers shared by the Glow screens. Keys are local 'YYYY-MM-DD'. */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

export const dayKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function fromKey(k: string) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Whole days from a to b (b later = positive). */
export function daysBetween(a: Date, b: Date) {
  const s = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((s(b) - s(a)) / 86400000);
}

/** Monday = 0 ... Sunday = 6. */
export const weekday = (d: Date = new Date()) => (d.getDay() + 6) % 7;

/** '17 November' */
export const dayMonth = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** 'November' */
export const monthName = (d: Date) => MONTHS[d.getMonth()];
/** 'May 2027' */
export const monYear = (d: Date) => `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;

/** '4:10 pm' */
export function clock(d: Date) {
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}`;
}

/** '3:00 pm' -> '3 pm', '3:30 pm' stays. */
export const shortClock = (t: string) => t.replace(':00', '');

/** Parse 'Aug 2027', '08/2027', '2027-08' or '2027-08-31' into the last day of that month (or that day). */
export function parseExpiry(s: string): string | null {
  const t = s.trim().toLowerCase();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return dayKey(new Date(+m[1], +m[2] - 1, +m[3]));
  let y: number | null = null;
  let mo: number | null = null;
  m = t.match(/^(\d{4})-(\d{1,2})$/);
  if (m) { y = +m[1]; mo = +m[2]; }
  m = t.match(/^(\d{1,2})\s*[/.-]\s*(\d{2,4})$/);
  if (m) { mo = +m[1]; y = +m[2] < 100 ? 2000 + +m[2] : +m[2]; }
  m = t.match(/^([a-z]{3,})\.?\s+(\d{2,4})$/);
  if (m) {
    const i = MONTHS.findIndex((x) => x.toLowerCase().startsWith(m![1].slice(0, 3)));
    if (i >= 0) { mo = i + 1; y = +m[2] < 100 ? 2000 + +m[2] : +m[2]; }
  }
  if (!y || !mo || mo < 1 || mo > 12) return null;
  return dayKey(new Date(y, mo, 0));
}

/** Indian grouping: 1800 -> '1,800', 125000 -> '1,25,000'. */
export function group(n: number) {
  const s = String(Math.round(Math.abs(n)));
  const last = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (n < 0 ? '-' : '') + (rest ? `${rest},${last}` : last);
}

export const rupees = (n: number) => `₹${group(n)}`;

/** '3 days', '1 day' */
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
