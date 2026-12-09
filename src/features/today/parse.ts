/**
 * Quick add: fixed phrases, no AI. Each phrase maps to one place in the app.
 * Anything else lands in notes.
 */
import type { Habit } from '@/features/habits/types';

export type Intent =
  | { kind: 'water'; ml: number }
  | { kind: 'squad'; name: string }
  | { kind: 'food'; place: 'Eating out' | 'Eating in' | 'Other'; food: string }
  | { kind: 'shopping'; item: string }
  | { kind: 'habit'; id: string; name: string }
  | { kind: 'idea'; text: string }
  | { kind: 'remind'; text: string; minutes: number | null; tomorrow: boolean }
  | { kind: 'note'; text: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function clock(h: string, m: string | undefined, ap: string | undefined) {
  let hour = Number(h) % 24;
  if (ap === 'pm' && hour < 12) hour += 12;
  if (ap === 'am' && hour === 12) hour = 0;
  return hour * 60 + Number(m ?? 0);
}

export function parse(raw: string, habits: Habit[], glassMl = 250, bottleMl = 1000): Intent | null {
  const t = raw.trim().replace(/\s+/g, ' ');
  const s = t.toLowerCase();
  if (!s) return null;

  let m = s.match(/^(?:drank|drink|had|water)\s+(\d+(?:\.\d+)?)\s*(ml|l|litres?|liters?|glass(?:es)?|bottles?)?(?:\s+(?:of\s+)?water)?$/);
  if (m) {
    const n = Number(m[1]);
    const u = m[2] ?? 'ml';
    const ml = u.startsWith('glass') ? n * glassMl : u.startsWith('bottle') ? n * bottleMl : u === 'ml' ? n : n * 1000;
    if (ml > 0) return { kind: 'water', ml: Math.round(ml) };
  }
  m = s.match(/^(?:drank|had) (a|one|two|three|\d+) (glass(?:es)?|bottles?)(?: of water)?$/);
  if (m) {
    const n = ({ a: 1, one: 1, two: 2, three: 3 } as Record<string, number>)[m[1]] ?? Number(m[1]);
    return { kind: 'water', ml: n * (m[2].startsWith('glass') ? glassMl : bottleMl) };
  }
  m = t.match(/^(?:spoke|talked) (?:to|with) (.+)$/i) ?? t.match(/^called (.+)$/i);
  if (m) return { kind: 'squad', name: m[1].trim() };
  m = t.match(/^ate (out|in)(?:,|:)?\s*(.*)$/i);
  if (m) return { kind: 'food', place: m[1].toLowerCase() === 'out' ? 'Eating out' : 'Eating in', food: m[2].trim() };
  m = t.match(/^ate(?:,|:)?\s+(.+)$/i);
  if (m) return { kind: 'food', place: 'Other', food: m[1].trim() };
  m = t.match(/^(?:buy|get|need) (.+)$/i);
  if (m) return { kind: 'shopping', item: cap(m[1].trim()) };
  m = t.match(/^idea[:,-]?\s*(.+)$/i);
  if (m) return { kind: 'idea', text: cap(m[1].trim()) };
  m = t.match(/^remind me to (.+?)(?: (tomorrow))?(?: at (\d{1,2})(?::(\d{2}))? ?(am|pm)?)?(?: (tomorrow))?$/i);
  if (m) return { kind: 'remind', text: cap(m[1].trim()), minutes: m[3] ? clock(m[3], m[4], m[5]?.toLowerCase()) : null, tomorrow: !!(m[2] || m[6]) };
  m = s.match(/^(.+?) (?:done|finished|complete|ticked)$/) ?? s.match(/^(?:did|done with|finished) (.+)$/);
  if (m) {
    const w = m[1].trim();
    const h = habits.find((x) => x.name.toLowerCase() === w || x.short.toLowerCase() === w || x.name.toLowerCase().startsWith(w));
    if (h) return { kind: 'habit', id: h.id, name: h.name };
  }
  return { kind: 'note', text: t };
}

/** The 'Goes to' line under the input. */
export function destination(i: Intent): string {
  switch (i.kind) {
    case 'water': return `Water, ${i.ml} ml`;
    case 'squad': return `Squad, ${cap(i.name)}`;
    case 'food': return i.food ? `Food, ${i.food}` : `Food, ${i.place.toLowerCase()}`;
    case 'shopping': return `Shopping, ${i.item}`;
    case 'habit': return `The grind, ${i.name}`;
    case 'idea': return 'Ideas';
    case 'remind': return 'Reminders';
    case 'note': return 'Notes';
  }
}
