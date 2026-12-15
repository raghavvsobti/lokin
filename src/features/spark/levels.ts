/** Levels. Level n needs 50 * n * (n + 1) lifetime Spark in all: 100, 300, 600, 1,000 ... */

const BANDS = ['Spark', 'Ember', 'Flame', 'Blaze', 'Bonfire', 'Sun', 'Star'] as const;
/** Levels in one band. */
export const BAND = 5;

/** Lifetime Spark a level needs. Level 0 needs none. */
export const needFor = (level: number): number => 50 * level * (level + 1);

/** The level a lifetime total has reached. 0 below 100 Spark. */
export function levelOf(total: number): number {
  const t = Math.max(0, Math.floor(total));
  let n = Math.floor((Math.sqrt(1 + (4 * t) / 50) - 1) / 2);
  while (needFor(n + 1) <= t) n += 1;
  while (n > 0 && needFor(n) > t) n -= 1;
  return n;
}

/** The band's name for a level: Spark, Ember, Flame, Blaze, Bonfire, Sun, Star, then Star 2, Star 3 ... */
export function nameOf(level: number): string {
  const band = Math.floor(Math.max(0, level) / BAND);
  if (band < BANDS.length) return BANDS[band];
  return `Star ${band - BANDS.length + 2}`;
}

/** The step inside the band, 1 to 5. */
export const tierOf = (level: number): number => (Math.max(0, level) % BAND) + 1;

/** "Ember 3": the band and the step in it. */
export function tierLabel(level: number): string {
  const name = nameOf(level);
  return /\d/.test(name) ? `${name} (${tierOf(level)})` : `${name} ${tierOf(level)}`;
}

export type Progress = { level: number; name: string; into: number; need: number; pct: number };

/** Where a lifetime total sits: the level, how far into it, how much it takes, and the percent. */
export function progress(total: number): Progress {
  const t = Math.max(0, Math.floor(total));
  const level = levelOf(t);
  const into = t - needFor(level);
  const need = needFor(level + 1) - needFor(level);
  return { level, name: nameOf(level), into, need, pct: Math.min(100, Math.round((into / need) * 100)) };
}
