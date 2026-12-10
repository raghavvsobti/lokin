import { create } from 'zustand';

import { reconcile } from '@/lib/notify';
import { AMAVASYA, EKADASHI, PURNIMA, useCalendar, type FastBasis } from './store';

/** For other features. Setup, Vault and Medicine call these. */

/** Re-plan calendar and fast pings now. The engine also does it at launch, on resume and after every calendar change. */
export async function syncFastReminders(): Promise<void> {
  await reconcile('fast').catch(() => undefined);
}

export type StarterFast = 'Ekadashi' | 'Purnima' | 'Amavasya';
const STARTERS: Record<StarterFast, FastBasis> = { Ekadashi: EKADASHI, Purnima: PURNIMA, Amavasya: AMAVASYA };

/**
 * Setup asks once "Do you keep fasts?" (SQUAD Fast spec 2). Each choice creates its rule unless one with the
 * same basis is already there. A weekday choice (0 is Monday) makes a weekly fast. Returns the new rule ids.
 */
export function createStarterFasts(choices: readonly (StarterFast | { weekday: number })[]): string[] {
  const s = useCalendar.getState();
  const ids: string[] = [];
  for (const c of choices) {
    const basis: FastBasis = typeof c === 'string' ? STARTERS[c] : { type: 'weekday', day: c.weekday };
    const name = typeof c === 'string' ? c : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][c.weekday]!;
    if (s.fasts.some((f) => f.deletedAt === null && JSON.stringify(f.basis) === JSON.stringify(basis))) continue;
    ids.push(useCalendar.getState().addFast({ name, basis }));
  }
  return ids;
}

/** A document the Vault picked for the event being edited. */
export type PickedDoc = { id: string; name: string };
export const usePickedDoc = create<{ picked: PickedDoc | null }>(() => ({ picked: null }));

/** Vault pick mode calls this with the chosen document, then goes back to EventAdd. */
export function pickVaultDoc(id: string, name: string): void {
  usePickedDoc.setState({ picked: { id, name } });
}
