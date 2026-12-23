/**
 * Cloud sync for photos (D? — see `sync.ts` for the store-data half). A person's photo, a story
 * cover, anything a synced store keeps as a `kind: 'photo'` `MediaRef`: its record already syncs
 * through `sync.ts`, but the bytes behind it live only on the phone that took it. This pushes those
 * bytes up to the account and pulls down whatever another device already uploaded, so the same
 * photo shows wherever you're signed in. Videos, audio and files are left alone: too big for this.
 */
import type { StoreEntry } from '../registry';
import { mediaExists, readMediaBytes, writeMediaBytes, type MediaRef } from '../media';
import { ApiError, api, apiGetBytes, apiPutBytes } from './api';
import { canSync, logMedia, saveCloud, useCloud } from './state';

type MediaFound = { url: string; mime: string };

const keyOf = (path: string): string => `/media/${encodeURIComponent(path)}`;

const markDone = (path: string): void => {
  saveCloud({ media: { ...useCloud.getState().media, [path]: true } });
};

async function syncOnePhoto(ref: MediaRef): Promise<void> {
  if (await mediaExists(ref)) {
    // This phone has the file. Upload it once; the server keeps overwriting the same slot if
    // something changes it later under the same path (which never happens today — a new photo is
    // always a new path), so one successful push is enough to call it done.
    const bytes = await readMediaBytes(ref.path);
    if (!bytes) { logMedia({ path: ref.path, did: 'fail', why: 'The photo is on this device but could not be read.' }); return; }
    await apiPutBytes(keyOf(ref.path), bytes, ref.mime);
    markDone(ref.path);
    logMedia({ path: ref.path, did: 'up' });
    return;
  }
  // No file here: a record for it arrived from another device. See whether that device has
  // already uploaded it; if not yet, leave it pending and check again next sync.
  // The bytes come through the Betterish server: a browser is not allowed to read the bucket's own link.
  const direct = await apiGetBytes(`${keyOf(ref.path)}/bytes`);
  if (direct) {
    await writeMediaBytes(ref.path, direct.bytes, direct.mime || ref.mime);
    markDone(ref.path);
    logMedia({ path: ref.path, did: 'down' });
    return;
  }
  // An older server only hands out the bucket's link.
  const found = await api<MediaFound>('GET', keyOf(ref.path));
  const res = await fetch(found.url);
  if (!res.ok) throw new Error('download failed');
  const bytes = new Uint8Array(await res.arrayBuffer());
  await writeMediaBytes(ref.path, bytes, found.mime || ref.mime);
  markDone(ref.path);
  logMedia({ path: ref.path, did: 'down' });
}

/** Why one photo did not sync, in words for the log. */
function whyOf(e: unknown): { did: 'wait' | 'fail'; why: string } {
  if (e instanceof ApiError) {
    if (e.status === 404) return { did: 'wait', why: 'Not on the server yet. The device that has this photo must sync first.' };
    const reason = (e.body as { reason?: string } | undefined)?.reason;
    return { did: 'fail', why: `${e.message}${reason ? ` (${reason})` : ''}${e.status ? ` [${e.status}]` : ''}` };
  }
  return { did: 'fail', why: e instanceof Error ? e.message : 'Unknown error' };
}

/** Push and pull every synced store's photos. Never throws: one photo's trouble does not stop the rest, or the store sync around it. */
export async function syncMedia(stores: readonly StoreEntry[]): Promise<void> {
  if (!canSync()) return;
  const refs = stores.flatMap((e) => e.mediaRefs()).filter((r) => r.kind === 'photo');
  const seen = new Set(refs.map((r) => r.path));
  const done = useCloud.getState().media;
  // A photo removed from every synced store (deleted, or its person removed) drops off the list,
  // so this never grows forever.
  if (Object.keys(done).some((p) => !seen.has(p))) {
    saveCloud({ media: Object.fromEntries(Object.entries(done).filter(([p]) => seen.has(p))) });
  }
  for (const ref of refs) {
    if (useCloud.getState().media[ref.path]) continue;
    await syncOnePhoto(ref).catch((e: unknown) => { const w = whyOf(e); logMedia({ path: ref.path, ...w }); if (__DEV__) console.warn('photo sync:', ref.path, w.why); });
  }
}
