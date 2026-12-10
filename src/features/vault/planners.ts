import { registerPlanner } from '@/lib/notify';
import type { PingRequest, Snap } from '@/lib/notify';
import { atMin, dayKey, minOf, type Ms } from '@/lib/time';
import { REMIND_MIN, reminderDate } from './logic';
import type { VaultIndexEntry, VaultSettings } from './types';

type VaultSnap = { docs: VaultIndexEntry[]; settings: VaultSettings };

/** The words of one document alert. Generic unless the user opted in to names. */
export function docAlert(e: Pick<VaultIndexEntry, 'type' | 'name'>, showNames: boolean): { title: string; body: string; publicTitle: string } {
  const generic = 'A document needs you';
  const named = showNames && e.name ? `${e.name} ${e.type === 'Ticket' ? 'is coming up' : 'expires soon'}` : generic;
  return { title: named, body: 'Open the vault to see which.', publicTitle: generic };
}

/** One alert per document with a date, at 9:00 local on the reminder day. */
export function planVault(v: VaultSnap, at: Ms): PingRequest[] {
  const today = dayKey(at);
  const nowMin = minOf(at);
  return v.docs
    .filter((e) => e.deletedAt === null)
    .flatMap((e) => {
      const r = reminderDate(e.expires, e.remind, today, nowMin);
      if (!r) return [];
      const alert = docAlert(e, v.settings.showNamesInAlerts);
      return [{ key: `vault:${e.id}:remind`, kind: 'vault' as const, ownerId: e.id, when: { type: 'once' as const, at: atMin(r.day, REMIND_MIN) }, ...alert, to: 'Vault' }];
    });
}

registerPlanner('vault', ['vault'], (snap: Snap, at) => planVault(snap.vault as VaultSnap, at));
