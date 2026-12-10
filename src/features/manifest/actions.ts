/**
 * What other features may call on manifest (D-stats, cross-feature contracts). Everything here goes
 * through the store, never around it.
 */
import { dayKey } from '@/lib/time';
import { nextPending, type Session } from './logic';
import { useManifest } from './store';

/** The next session still to do today, or undefined. */
export function nextManifestSession(): Session | undefined {
  const { items, marks } = useManifest.getState();
  return nextPending(items, marks, dayKey());
}

/** The route params that open the next pending session, or null when there is none. */
export function nextSessionParams(): { id: string; slotId: string; time: string } | null {
  const s = nextManifestSession();
  return s ? { id: s.m.id, slotId: s.slot.id, time: String(s.slot.minutes) } : null;
}
