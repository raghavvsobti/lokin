import { registry } from '@/lib/registry';
import { adoptZenMedia } from './legacy';
import { useZen } from './store';

/** At launch, once the store has loaded, move old cache files into durable storage. */
export async function bootZen(): Promise<void> {
  await registry.whenHydrated(['zen'], 2000);
  if (useZen.getState().sessions.some((s) => s.legacyUri)) await adoptZenMedia().catch(() => undefined);
}

if (typeof jest === 'undefined') void bootZen();
