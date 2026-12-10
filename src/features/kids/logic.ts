/**
 * Whether the feature that reads each kid switch has shipped. A switch nobody reads stays off
 * and reads "Coming soon" (SQUAD Kids spec 5). Flip a flag when Cards or Today reads `kids.flags`.
 */
export const KID_FLAG_OWNERS = { flashCards: false, routine: false } as const;

/** Age line for the profile, or null with no birth year. */
export const bornLine = (birthYear: number | undefined): string | null => (birthYear ? `Born ${birthYear}` : null);

export type YearCheck = { ok: true; year: number | undefined } | { ok: false; error: string };

/** Check the birth year text. Empty is fine. A year that has not happened is rejected. */
export function checkBirthYear(text: string, thisYear: number): YearCheck {
  const t = text.trim();
  if (!t) return { ok: true, year: undefined };
  if (!/^\d{4}$/.test(t)) return { ok: false, error: 'Enter a four digit year.' };
  const y = Number(t);
  if (y > thisYear) return { ok: false, error: 'Pick a year that has happened.' };
  if (y < thisYear - 30) return { ok: false, error: 'Pick a year in the last 30 years.' };
  return { ok: true, year: y };
}

/** The routine line under Daily routine: the kid's steps joined by commas, or nothing. */
export const routineLine = (steps: readonly string[]): string | undefined => (steps.length ? steps.join(', ') : undefined);
