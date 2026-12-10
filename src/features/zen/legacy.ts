/** Moves Zen audio from the cache into durable storage (see manifest/legacy.ts). */
import { importUri } from '@/lib/media';
import { useZen } from './store';

export type AdoptResult = { moved: number; missing: number; kept: number };

let running: Promise<AdoptResult> | null = null;

async function run(): Promise<AdoptResult> {
  const out: AdoptResult = { moved: 0, missing: 0, kept: 0 };
  for (const s of useZen.getState().sessions.filter((x) => x.legacyUri && !x.media)) {
    const res = await importUri(s.legacyUri as string, { feature: 'zen', kind: 'audio' });
    if (res.ok) {
      useZen.getState().setSessionMedia(s.id, { media: res.value, legacyUri: null, missing: false });
      out.moved += 1;
    } else if (res.reason === 'io' || res.reason === 'unsupported') {
      useZen.getState().setSessionMedia(s.id, { legacyUri: null, missing: true });
      out.missing += 1;
    } else out.kept += 1;
  }
  return out;
}

/** Adopt old cache files. Calls made while one run is going share it. */
export function adoptZenMedia(): Promise<AdoptResult> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}
