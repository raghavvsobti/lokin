export type Candidate = { id: string; name: string; rel: string; /** Days since you last spoke. Null: never logged. */ days: number | null };

/** FNV-1a, so a spin is repeatable from its seed (tests) and never needs Math.random. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

/** Tickets in the draw: the longer the silence, the more tickets. Never spoken counts as 60 days. */
export const weight = (c: Candidate): number => 1 + Math.min(120, c.days ?? 60);

/** Pick someone, favouring people you have not spoken to in a while. `skip` is the last pick, so a respin changes. */
export function pick(pool: readonly Candidate[], seed: number, skip?: string): Candidate | null {
  const list = pool.length > 1 && skip ? pool.filter((c) => c.id !== skip) : [...pool];
  if (!list.length) return null;
  const total = list.reduce((a, c) => a + weight(c), 0);
  let r = hash(`spin:${seed}`) % total;
  for (const c of list) { r -= weight(c); if (r < 0) return c; }
  return list[list.length - 1]!;
}

export function silence(c: Candidate): string {
  if (c.days === null) return 'No chat logged yet';
  if (c.days === 0) return 'You spoke today';
  if (c.days === 1) return 'You spoke yesterday';
  return c.days >= 60 ? `${Math.round(c.days / 30)} months of silence` : `${c.days} days of silence`;
}

/** Something to open with, by how long it has been. */
export function opener(c: Candidate, seed: number): string {
  const first = c.name.trim().split(/\s+/)[0] ?? c.name;
  const fresh = [`Hey ${first}, what are you up to this week?`, `${first}! Quick call later?`, `Saw something that reminded me of you, ${first}.`];
  const stale = [`${first}, it has been too long. How are you, really?`, `Thinking of you, ${first}. Free for a catch-up this week?`, `${first}! I owe you a call. When works?`];
  const set = (c.days ?? 60) >= 21 ? stale : fresh;
  return set[hash(`open:${seed}:${c.id}`) % set.length]!;
}
