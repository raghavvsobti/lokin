import { live } from '@/lib/record';
import { useSquad, type CallSource, type Person } from './store';

/** Log a call with this person. Quick add and Person call this. */
export function logCall(personId: string, source: CallSource = 'manual', at?: number): string | null {
  const p = useSquad.getState().people.find((x) => x.id === personId && x.deletedAt === null);
  return p ? useSquad.getState().logCall(personId, at, source) : null;
}

/** Live people whose name contains the text, case blind, best match first. */
export function findPeopleByName(text: string): Person[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const rank = (p: Person) => (p.name.toLowerCase() === q ? 0 : p.name.toLowerCase().startsWith(q) ? 1 : 2);
  return live(useSquad.getState().people)
    .filter((p) => p.name.toLowerCase().includes(q))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/**
 * The people the Map may list: live people with a squad link (P2). Kids live in their own store
 * and never appear here, so a kid can never be shared with or located (SQUAD Kids spec 9).
 */
export function squadMapPeople(): Person[] {
  return live(useSquad.getState().people).filter((p) => !!p.linkId);
}
