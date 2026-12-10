/**
 * Moves recordings and pictures from the cache (apk-141bb7b kept absolute cache URIs) into durable
 * storage through `src/lib/media`. Android clears the cache, so a file that is still there is copied
 * and a file that is gone is flagged missing. Safe to run again: it only touches rows with `legacyUri`.
 */
import { importUri } from '@/lib/media';
import { useManifest } from './store';

export type AdoptResult = { moved: number; missing: number; kept: number };

let running: Promise<AdoptResult> | null = null;

async function run(): Promise<AdoptResult> {
  const out: AdoptResult = { moved: 0, missing: 0, kept: 0 };
  const s = useManifest.getState();

  for (const r of s.recordings.filter((x) => x.legacyUri && !x.media)) {
    const res = await importUri(r.legacyUri as string, { feature: 'manifest', kind: 'audio' });
    if (res.ok) {
      useManifest.getState().setRecordingMedia(r.id, { media: res.value, legacyUri: null, missing: false });
      out.moved += 1;
    } else if (res.reason === 'io' || res.reason === 'unsupported') {
      useManifest.getState().setRecordingMedia(r.id, { legacyUri: null, missing: true });
      out.missing += 1;
    } else out.kept += 1;
  }

  for (const p of s.pictures.filter((x) => x.legacyUri && !x.media)) {
    const res = await importUri(p.legacyUri as string, { feature: 'vision', kind: 'photo' });
    if (res.ok) {
      const { w, h } = res.value;
      useManifest.getState().setPictureMedia(p.id, { media: res.value, legacyUri: null, missing: false, ...(w && h ? { width: w, height: h } : {}) });
      out.moved += 1;
    } else if (res.reason === 'io' || res.reason === 'unsupported') {
      useManifest.getState().setPictureMedia(p.id, { legacyUri: null, missing: true });
      out.missing += 1;
    } else out.kept += 1;
  }
  return out;
}

/** Adopt old cache files. Calls made while one run is going share it. */
export function adoptManifestMedia(): Promise<AdoptResult> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}
