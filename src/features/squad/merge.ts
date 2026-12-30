import { remove, touch } from '@/lib/record';

import { numbersOf, sameNumber, splitNumbers } from './links';
import { useSquad, type Person } from './store';

const FILL = ['note', 'photo', 'photoFocus', 'photoUri', 'insta', 'birthday', 'anniversary', 'pronoun', 'callAs', 'wish', 'ideas', 'lastGift', 'sizes', 'linkId', 'filledAt'] as const;

/** One person out of two: `keep` wins, its blanks are filled from `from`, and every number is kept. Pure. */
export function mergedPerson(keep: Person, from: Person): Partial<Person> {
  const patch: Record<string, unknown> = {};
  for (const k of FILL) if ((keep[k] === undefined || keep[k] === null) && from[k] != null) patch[k] = from[k];
  // A photo and its framing go together.
  if (keep.photo) delete patch.photoFocus;
  if (keep.photo || keep.photoUri) { delete patch.photo; delete patch.photoUri; delete patch.photoFocus; }
  // A city and its time zone go together too.
  if (!keep.city && !keep.tz) { if (from.city) patch.city = from.city; if (from.tz) patch.tz = from.tz; }
  if (keep.everyDays === null && from.everyDays !== null) patch.everyDays = from.everyDays;
  if (Math.max(keep.wishedYear ?? 0, from.wishedYear ?? 0)) patch.wishedYear = Math.max(keep.wishedYear ?? 0, from.wishedYear ?? 0);
  if (from.talk?.length) patch.talk = [...(keep.talk ?? []), ...from.talk];
  Object.assign(patch, splitNumbers([...numbersOf(keep), ...numbersOf(from)]));
  const ids = [...new Set([keep.contactId, ...(keep.contactIds ?? []), from.contactId, ...(from.contactIds ?? [])].filter((x): x is string => !!x))];
  if (ids.length) { patch.contactId = ids[0]; patch.contactIds = ids.length > 1 ? ids.slice(1) : undefined; }
  return patch as Partial<Person>;
}

/** Fold `fromId` into `keepId`: calls and texts move over, the double is removed. Returns the undo. */
export function mergeIn(keepId: string, fromId: string): () => void {
  const s = useSquad.getState();
  const keep = s.people.find((p) => p.id === keepId && p.deletedAt === null);
  const from = s.people.find((p) => p.id === fromId && p.deletedAt === null);
  if (!keep || !from || keepId === fromId) return () => undefined;
  const calls = new Set(s.calls.filter((c) => c.personId === fromId).map((c) => c.id));
  const texts = new Set((s.texts ?? []).filter((t) => t.personId === fromId).map((t) => t.id));
  useSquad.setState((o) => ({
    people: o.people.map((p) => (p.id === keepId ? touch(p, mergedPerson(p, from)) : p.id === fromId ? remove(p) : p)),
    calls: o.calls.map((c) => (calls.has(c.id) ? touch(c, { personId: keepId }) : c)),
    texts: o.texts?.map((t) => (texts.has(t.id) ? touch(t, { personId: keepId }) : t)),
  }));
  // Undo writes with a new time, so a synced phone takes it as the latest word.
  return () => useSquad.setState((o) => ({
    people: o.people.map((p) => (p.id === keepId ? { ...keep, updatedAt: touch(p).updatedAt } : p.id === fromId ? { ...from, updatedAt: touch(p).updatedAt } : p)),
    calls: o.calls.map((c) => (calls.has(c.id) ? touch(c, { personId: fromId }) : c)),
    texts: o.texts?.map((t) => (texts.has(t.id) ? touch(t, { personId: fromId }) : t)),
  }));
}

const words = (n: string) => n.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** People who are probably this one saved again: a shared number, the same name, or one name inside the other. */
export function twinsOf(p: Person, people: readonly Person[]): Person[] {
  const mine = numbersOf(p);
  const a = words(p.name);
  return people.filter((x) => {
    if (x.id === p.id) return false;
    if (numbersOf(x).some((n) => mine.some((m) => sameNumber(m, n)))) return true;
    const b = words(x.name);
    return !!a && !!b && (a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `));
  });
}
