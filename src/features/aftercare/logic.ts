import type { Snap } from '@/lib/stats';
import type { Day } from '@/lib/time';

export type Why = 'party' | 'drinks' | 'sleep';
export type Aftercare = { why: Why; title: string; line: string; /** Water still to drink before the day's goal. */ waterLeftMl: number; glassMl: number; mealOpen: boolean };

type Need = Pick<Snap, 'checkin' | 'glow' | 'water'>;

/**
 * The morning after: a party or a few drinks logged in today's check-in, or under 5 hours of sleep
 * last night. Returns what a kind friend would say, or null on an ordinary day.
 */
export function aftercare(s: Need, today: Day, hour: number): Aftercare | null {
  const d = (s.checkin?.days ?? []).find((x) => x.day === today);
  const body = (s.glow?.body ?? []).find((b) => b.day === today && b.deletedAt === null);
  const why: Why | null = d?.drinks === 'Party' ? 'party' : d?.drinks === 'A few' ? 'drinks' : body?.sleepMin != null && body.sleepMin < 300 ? 'sleep' : null;
  if (!why) return null;
  const drunk = (s.water?.entries ?? []).filter((e) => e.day === today && e.deletedAt === null).reduce((a, e) => a + e.ml, 0);
  const goal = (s.water?.goal || 2000) + (why === 'sleep' ? 0 : 500);
  const mealOpen = !d?.meals?.breakfast && hour < 14 ? true : !d?.meals?.lunch && hour >= 14 && hour < 20;
  const title = why === 'party' ? 'Big night. Easy does it.' : why === 'drinks' ? 'A few last night. Top up.' : 'Short night. Go gentle.';
  const line = why === 'sleep'
    ? 'Under 5 hours of sleep. Skip the hero stuff, keep the basics, and aim for an early night.'
    : 'Water first, real food second, and nobody needs your best work before noon.';
  return { why, title, line, waterLeftMl: Math.max(0, goal - drunk), glassMl: s.water?.glass || 250, mealOpen };
}
