import { plural } from '@/lib/format';
import { addDays, diffDays, type Day } from '@/lib/time';

export const WHEN = { '1 month': 30, '3 months': 91, '6 months': 182, '1 year': 365 } as const;
export type When = keyof typeof WHEN;
export const WHENS = Object.keys(WHEN) as When[];

export type CapsuleLike = { openOn: Day; openedAt: number | null };
export type State = 'sealed' | 'ready' | 'opened';

export const stateOf = (c: CapsuleLike, today: Day): State => (c.openedAt !== null ? 'opened' : c.openOn <= today ? 'ready' : 'sealed');
export const openDay = (today: Day, when: When): Day => addDays(today, WHEN[when]);

export function waitLine(c: CapsuleLike, today: Day): string {
  const n = diffDays(today, c.openOn);
  if (n <= 0) return 'Ready to open';
  if (n === 1) return 'Opens tomorrow';
  return n > 60 ? `Opens in ${Math.round(n / 30)} months` : `Opens in ${plural(n, 'day')}`;
}

export function problem(text: string): string | null {
  return text.trim().length < 3 ? 'Write a line or two first.' : null;
}
