/** What other features may do to Adulting chores. Reads go through `useStat('home.*')`. */
import type { Day } from '@/lib/time';
import { useHome } from './store';

/** A full service was logged: mark the car service chore done. Finds it by kind, not by name. */
export function markServiceDone(day: Day): boolean {
  const { chores, markDone } = useHome.getState();
  const c = chores.find((x) => x.deletedAt === null && x.for === 'Car' && x.kind === 'service');
  if (!c) return false;
  if (!c.lastDone || day > c.lastDone) markDone(c.id, day);
  return true;
}
