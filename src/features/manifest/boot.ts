import { registry } from '@/lib/registry';
import { adoptManifestMedia } from './legacy';
import { useManifest } from './store';

/** At launch, once the store has loaded, move old cache files into durable storage. */
export async function bootManifest(): Promise<void> {
  await registry.whenHydrated(['manifest'], 2000);
  const s = useManifest.getState();
  if (s.recordings.some((r) => r.legacyUri) || s.pictures.some((p) => p.legacyUri)) await adoptManifestMedia().catch(() => undefined);
}

if (typeof jest === 'undefined') void bootManifest();
