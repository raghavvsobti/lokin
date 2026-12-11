/** Pure packing rules: the suggested list and the dates line. */
import { formatDay, plural } from '@/lib/format';
import { diffDays, parseDay, type Day } from '@/lib/time';
import type { PackInput, Trip } from './store';

/** The suggested list for a trip of `nights` nights. Previewed first, the user unticks what they do not want. */
export function suggest(nights: number, opts: { gym?: boolean } = {}): PackInput[] {
  const days = Math.max(1, nights + 1);
  const small = Math.min(days, 7);
  const out: PackInput[] = [
    { name: `${small} underwear`, sub: days > 7 ? 'Then laundry' : '', source: 'wardrobe' },
    { name: `${small} pairs of socks`, sub: days > 7 ? 'Then laundry' : '', source: 'wardrobe' },
    { name: `${Math.ceil(days / 2)} tops`, source: 'wardrobe' },
    { name: `${Math.ceil(days / 3)} bottoms`, source: 'wardrobe' },
    { name: opts.gym ? '2 pairs of shoes' : 'Shoes', sub: opts.gym ? 'One for the gym' : '', source: 'wardrobe' },
    { name: 'Charger', source: 'manual' },
    { name: 'ID', source: 'vault' },
    { name: 'Ticket', source: 'vault' },
  ];
  return out;
}

function dayMonth(d: Day): string {
  const { m } = parseDay(d);
  const long = formatDay(d, 'long'); // `Tuesday, 8 December`
  const comma = long.indexOf(',');
  void m;
  return comma >= 0 ? long.slice(comma + 1).trim() : long;
}

/** `14 to 16 December, 2 nights`, `31 December to 2 January, 2 nights`, `14 December, day trip`. */
export function tripDates(t: Pick<Trip, 'from' | 'to'>): string {
  const n = diffDays(t.from, t.to);
  if (n <= 0) return `${dayMonth(t.from)}, day trip`;
  const a = parseDay(t.from);
  const b = parseDay(t.to);
  const span = a.y === b.y && a.m === b.m ? `${dayMonth(t.from)} to ${b.d}` : `${dayMonth(t.from)} to ${dayMonth(t.to)}`;
  return `${span}, ${plural(n, 'night')}`;
}
