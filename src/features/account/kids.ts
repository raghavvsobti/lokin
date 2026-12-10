import { adoptAccountKids } from '@/features/kids/migrate';
import { registry } from '@/lib/registry';
import { now } from '@/lib/time';
import { useAccount } from './store';

/**
 * At launch, once both stores have loaded, move the kids that build apk-141bb7b kept in the
 * account store into the kids store (Q-D19). Runs every launch, moves a kid once.
 */
export async function adoptKids(): Promise<number> {
  await registry.whenHydrated(['account', 'kids'], 2000);
  return adoptAccountKids(() => useAccount.getState().kids, () => useAccount.setState({ kids: [] }), now());
}

if (typeof jest === 'undefined') void adoptKids();
