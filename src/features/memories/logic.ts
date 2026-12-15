import { firstName } from '@/features/squad/logic';
import { formatDay, plural } from '@/lib/format';
import { parseDay, yearlyDay, type Day } from '@/lib/time';
import type { Memory } from './store';

type Named = { id: string; name: string };

/** The names of the people on a memory, in the order saved. People who are gone are left out. */
export const namesOf = (m: Pick<Memory, 'people'>, people: readonly Named[]): string[] =>
  m.people.flatMap((id) => { const p = people.find((x) => x.id === id); return p ? [p.name] : []; });

/** `14 Dec · with Asha · Dubai`. Parts that are missing leave out. Two names read `Asha and Kabir`, more read `Asha, Kabir and Nani`. */
export function metaLine(m: Pick<Memory, 'day' | 'people' | 'place'>, people: readonly Named[]): string {
  const first = namesOf(m, people).map(firstName);
  const who = first.length === 0 ? null : `with ${first.length === 1 ? first[0] : `${first.slice(0, -1).join(', ')} and ${first[first.length - 1]}`}`;
  return [formatDay(m.day, 'short'), who, m.place?.trim() || null].filter(Boolean).join(' · ');
}

/** Memories whose text, place or a person's name contains every word of `query`. A blank query keeps all. */
export function searchMemories(list: readonly Memory[], query: string, people: readonly Named[]): Memory[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...list];
  return list.filter((m) => {
    const hay = `${m.text} ${m.place ?? ''} ${namesOf(m, people).join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

export type MonthGroup = { key: string; title: string; items: Memory[] };

/** Group by month of the memory's day, newest month first. `list` must be newest first already. */
export function groupByMonth(list: readonly Memory[]): MonthGroup[] {
  const out: MonthGroup[] = [];
  for (const m of list) {
    const key = m.day.slice(0, 7);
    const last = out[out.length - 1];
    if (last && last.key === key) last.items.push(m);
    else out.push({ key, title: formatDay(m.day, 'monthYear'), items: [m] });
  }
  return out;
}

/** Years back when `day` falls on the same month and day as `today`, in an earlier year. A 29 Feb memory matches 28 Feb in a common year. Else null. */
export function yearsAgo(day: Day, today: Day): number | null {
  const a = parseDay(day);
  const t = parseDay(today);
  const years = t.y - a.y;
  if (years < 1) return null;
  return yearlyDay(t.y, a.m, a.d, 'feb28') === today ? years : null;
}

/** The memories for "On this day": same month and day in an earlier year, oldest year first. Never one from this year. */
export function onThisDay(list: readonly Memory[], today: Day): { memory: Memory; years: number }[] {
  return list
    .flatMap((memory) => { const years = yearsAgo(memory.day, today); return years === null ? [] : [{ memory, years }]; })
    .sort((a, b) => b.years - a.years || a.memory.createdAt - b.memory.createdAt);
}

/** `On this day, 1 year ago`. */
export const onThisDayLabel = (years: number): string => `On this day, ${plural(years, 'year')} ago`;

/** True when a live memory exists for `day`. */
export const hasMemoryOn = (list: readonly Memory[], day: Day): boolean => list.some((m) => m.deletedAt === null && m.day === day);

