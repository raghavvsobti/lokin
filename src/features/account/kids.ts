import { adoptAccountKids } from '@/features/kids/migrate';
import { registry } from '@/lib/registry';
import { now } from '@/lib/time';
import { adoptAccountPrefs } from './adopt';
import { useAccount } from './store';

/**
 * At launch, once both stores have loaded, move the kids that build apk-141bb7b kept in the
 * account store into the kids store (Q-D19). Runs every launch, moves a kid once.
 */
export async function adoptKids(capMs = 2000): Promise<number> {
  // Moving before both stores load would let the kids store's late hydration overwrite the moved
  // kids after the account copy is cleared: data loss. So a timeout moves nothing.
  if ((await registry.whenHydrated(['account', 'kids', 'settings', 'pings'], capMs)) !== 'ok') return 0;
  adoptAccountPrefs();
  return adoptAccountKids(() => useAccount.getState().kids, () => useAccount.setState({ kids: [] }), now());
}

if (typeof jest === 'undefined') void adoptKids().then((n) => (n === 0 ? adoptKids(60_000) : n));
