/** Pure wardrobe rules: names, labels, wash wording, the Copy for AI text. */
import { formatDay, plural } from '@/lib/format';
import { live } from '@/lib/record';
import { diffDays, dayKey, weekday, type Day } from '@/lib/time';
import { CAT_PLURAL, TILE_ORDER, clothStats, colorName, inWash, pieces, sortedFits, type Cloth, type Fit, type Wear } from './store';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** `Back today`, `Back Friday` within 6 days, else `Back 12 Dec`. */
export function backText(until: Day, today: Day = dayKey()): string {
  const n = diffDays(today, until);
  if (n <= 0) return 'Back today';
  if (n <= 6) return `Back ${WEEKDAYS[weekday(until)]}`;
  return `Back ${formatDay(until, 'short')}`;
}

/** `Yes, back Fri`, `Yes, back today`, `No`. */
export function laundryValue(c: Pick<Cloth, 'washUntil'>, today: Day = dayKey()): string {
  if (!inWash(c, today) || !c.washUntil) return 'No';
  const n = diffDays(today, c.washUntil);
  if (n <= 0) return 'Yes, back today';
  return `Yes, back ${n <= 6 ? WEEKDAYS[weekday(c.washUntil)].slice(0, 3) : formatDay(c.washUntil, 'short')}`;
}

/** Lower the first letter of every word after the first. */
const joinLower = (names: string[]): string => names.map((n, i) => (i ? n.charAt(0).toLowerCase() + n.slice(1) : n)).join(', ');

/** The name of a piece, with `(removed)` when it is deleted or gone. */
export function pieceName(id: string, items: readonly Cloth[]): string {
  const c = items.find((i) => i.id === id);
  if (!c) return 'A piece (removed)';
  return c.deletedAt === null ? c.name : `${c.name} (removed)`;
}

/** 'White shirt, jeans': shoes left out unless that is all there is. */
export function fitLabel(f: Pick<Fit, 'clothIds'>, items: readonly Cloth[]): string {
  const ps = f.clothIds.map((id) => ({ id, c: items.find((i) => i.id === id) }));
  const main = ps.filter((p) => p.c?.cat !== 'Shoes');
  return joinLower((main.length ? main : ps).map((p) => pieceName(p.id, items)));
}

/** Pieces worn with this one in logged fits, shoes left out. */
export function wornWith(id: string, fits: readonly Fit[], items: readonly Cloth[]): string {
  const ids: string[] = [];
  live(fits).filter((f) => f.clothIds.includes(id)).forEach((f) => f.clothIds.forEach((x) => { if (x !== id && !ids.includes(x)) ids.push(x); }));
  const ps = ids.map((x) => items.find((i) => i.id === x)).filter((c): c is Cloth => !!c && c.deletedAt === null && c.cat !== 'Shoes');
  return joinLower(ps.map((p) => p.name));
}

/** Pieces not worn for `days` days, never worn first. Soft deleted pieces are left out. */
export function leastWorn(items: readonly Cloth[], wears: readonly Wear[], fits: readonly Fit[], n: number, today: Day, days = 60): { id: string; name: string; days: number | null }[] {
  return live(items)
    .map((c) => {
      const last = clothStats(c.id, wears, fits).lastWorn;
      return { id: c.id, name: c.name, days: last === null ? null : diffDays(dayKey(last), today), washing: inWash(c, today) };
    })
    .filter((x) => !x.washing && (x.days === null || x.days >= days))
    .sort((a, b) => (a.days === null ? 1e9 : a.days) < (b.days === null ? 1e9 : b.days) ? 1 : -1)
    .slice(0, n)
    .map(({ id, name, days: d }) => ({ id, name, days: d }));
}

/** Text for Copy for AI and Share list. */
export function wardrobeText(items: readonly Cloth[], wears: readonly Wear[], fits: readonly Fit[], today: Day = dayKey()): string {
  const list = live(items);
  const lines: string[] = [`My wardrobe (${plural(pieces(items), 'piece')}). Help me plan outfits from what I own.`];
  for (const cat of TILE_ORDER) {
    const group = list.filter((i) => i.cat === cat);
    if (!group.length) continue;
    lines.push('', `${CAT_PLURAL[cat]}:`);
    for (const i of group) {
      const s = clothStats(i.id, wears, fits);
      const bits = [colorName(i.color), i.size && `size ${i.size}`, i.count > 1 && `x${i.count}`, i.season !== 'All year' && i.season.toLowerCase(), i.brand, inWash(i, today) && 'in the wash', s.lastWorn !== null && `last worn ${formatDay(dayKey(s.lastWorn), 'short')}`, s.wears > 0 && plural(s.wears, 'wear')].filter(Boolean);
      lines.push(`- ${i.name}${bits.length ? ` (${bits.join(', ')})` : ''}`);
    }
  }
  const recent = sortedFits(fits).slice(0, 5);
  if (recent.length) {
    lines.push('', 'Recent fits:');
    recent.forEach((f) => lines.push(`- ${formatDay(dayKey(f.at), 'short')}, ${f.occasion}: ${fitLabel(f, items)}${f.rating ? ` (${f.rating.toLowerCase()})` : ''}`));
  }
  return lines.join('\n');
}
