/** What Today says. Pure: no clock, no stores. Short, dry, never a pep talk. */

export type Part = 'morning' | 'afternoon' | 'evening' | 'night';

export function partOfDay(min: number): Part {
  if (min < 300) return 'night';
  if (min < 720) return 'morning';
  if (min < 1020) return 'afternoon';
  if (min < 1260) return 'evening';
  return 'night';
}

const WORD: Record<Part, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' };

const LINES: Record<Part, readonly string[]> = {
  morning: ['Small wins before coffee.', 'Nobody is watching. Go anyway.', 'One thing, then the next thing.'],
  afternoon: ['Halfway. Still counts.', 'Lunch is a valid plan.', 'The slump is temporary. The list is not.'],
  evening: ['Close what you can. Leave the rest.', 'Last stretch. Snacks allowed.', 'Almost a whole day. Look at you.'],
  night: ['Screens down soon. Future you says thanks.', 'Sleep counts as a habit.', 'Tomorrow is already queued up.'],
};

/** The big greeting and the line under it. `seed` rotates the line, so pass the day number. */
export function greet(min: number, name: string, seed: number): { head: string; line: string } {
  const part = partOfDay(min);
  const who = name.trim();
  const head = min < 300 ? (who ? `Still up, ${who}?` : 'Still up?') : who ? `${WORD[part]}, ${who}.` : `${WORD[part]}.`;
  const pool = LINES[part];
  return { head, line: pool[((seed % pool.length) + pool.length) % pool.length] };
}

export type StoryInput = { done: number; total: number; lit: boolean; target: 'all' | number; part: Part };

/** One line about how the day is going and what lights the flame. */
export function dayStory({ done, total, lit, target, part }: StoryInput): { line: string } {
  if (total === 0) return { line: 'Nothing scheduled. Suspicious, but fine.' };
  if (done >= total) return { line: `All ${total} done. Go be unproductive.` };
  if (lit) return { line: 'Flame is lit. The rest is a bonus.' };
  const need = Math.max(1, (target === 'all' ? total : Math.min(target, total)) - done);
  const tail = done === 0 ? `Tick ${need} and the flame lights.` : `${need} more and the flame lights.`;
  return { line: done === 0 && (part === 'evening' || part === 'night') ? `Nothing yet. ${tail}` : tail };
}
