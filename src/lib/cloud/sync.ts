import { AppState } from 'react-native';

import { registry, type StoreEntry } from '../registry';
import { now } from '../time';
import { api, ApiError } from './api';
import { syncMedia } from './media';
import { mergeStore } from './merge';
import { canSync, useCloud, saveCloud } from './state';

export { canSync };

/** Stores that describe this phone, not you. They never leave it. */
const DEVICE_ONLY = new Set(['auth']);

type Remote = { name: string; rev: number; data: unknown; updatedAt: number };

/** A short stable fingerprint of a store's data, to tell whether this phone changed it. */
export function hashOf(v: unknown): string {
  const s = JSON.stringify(v) ?? '';
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${s.length.toString(36)}.${h.toString(36)}`;
}

const syncable = (): StoreEntry[] => registry.list().filter((e) => e.sync !== 'local' && !DEVICE_ONLY.has(e.name));

async function pushOne(e: StoreEntry, baseRev: number | null, data: unknown, tries = 2): Promise<void> {
  try {
    const r = await api<{ rev: number }>('PUT', `/sync/${e.name}`, { baseRev, data });
    saveCloud({ meta: { ...useCloud.getState().meta, [e.name]: { rev: r.rev, hash: hashOf(data) } } });
  } catch (err) {
    // Someone else (the web app, another phone) wrote first: merge theirs in and try again.
    if (err instanceof ApiError && err.code === 'conflict' && tries > 1) {
      const cur = err.body as Remote;
      const merged = mergeStore(e.snapshot(), cur.data, true);
      e.restore(merged);
      return pushOne(e, cur.rev, e.snapshot(), tries - 1);
    }
    throw err;
  }
}

async function syncOne(e: StoreEntry, remoteRev: number | undefined): Promise<void> {
  const meta = useCloud.getState().meta[e.name];
  const local = e.snapshot();
  const changedHere = !meta || hashOf(local) !== meta.hash;
  if (remoteRev === undefined) {
    // Nothing on the server yet. An untouched store is not worth a document.
    if (!e.isEmpty()) await pushOne(e, null, local);
    return;
  }
  if (meta && meta.rev === remoteRev) {
    if (changedHere) await pushOne(e, remoteRev, local);
    return;
  }
  const remote = await api<Remote>('GET', `/sync/${e.name}`);
  // Read again: something may have been ticked or typed while the server answered.
  const mine = e.snapshot();
  const changedMine = !meta || hashOf(mine) !== meta.hash;
  // A store this phone never synced, still empty: take the account's copy as it is. A device joining
  // an account for the first time lets the account's settings win (its defaults are not choices);
  // records from both sides are still kept.
  const merged = !meta && e.isEmpty() ? remote.data : mergeStore(mine, remote.data, meta ? changedMine : false);
  if (hashOf(merged) !== hashOf(mine)) e.restore(merged);
  const after = e.snapshot();
  if (hashOf(after) !== hashOf(remote.data)) await pushOne(e, remote.rev, after);
  else saveCloud({ meta: { ...useCloud.getState().meta, [e.name]: { rev: remote.rev, hash: hashOf(after) } } });
}

/** How many stores move at once. A browser opens six connections to one server. */
const AT_ONCE = 6;

/** The server is out of reach or the session is over: every other store would fail the same way. */
const hopeless = (err: unknown): boolean => err instanceof ApiError && (err.status === 0 || err.status === 401);

/**
 * Settings first (they decide which screen opens), then the rest side by side. One store the server
 * will not take does not hold up the others. What is in flight finishes before a failure is
 * reported, so two runs never overlap.
 */
async function syncStores(entries: StoreEntry[], revs: Map<string, number>): Promise<void> {
  const failed: { name: string; err: unknown }[] = [];
  const one = async (e: StoreEntry) => {
    try { await syncOne(e, revs.get(e.name)); } catch (err) { failed.push({ name: e.name, err }); }
  };
  const stopped = () => failed.some((f) => hopeless(f.err));
  const queue = entries.filter((e) => e.health() !== 'readonly');
  const first = queue.findIndex((e) => e.name === 'settings');
  if (first >= 0) await one(queue.splice(first, 1)[0]!);
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (queue.length > 0 && !stopped()) await one(queue.shift()!);
  }));
  const worst = failed.find((f) => hopeless(f.err));
  if (worst) throw worst.err;
  if (failed.length > 0) {
    const why = failed[0]!.err;
    throw new Error(`Did not sync: ${failed.map((f) => f.name).join(', ')}. ${why instanceof Error ? why.message : ''}`.trim());
  }
}

let running: Promise<boolean> | null = null;
let again = false;

/** Pull what changed on the account, merge it in, push what changed here. One run at a time. Photos are not waited for. */
export function syncRecords(): Promise<boolean> {
  if (!canSync()) return Promise.resolve(false);
  if (running) { again = true; return running; }
  running = (async () => {
    saveCloud({ status: 'syncing', error: null });
    try {
      await registry.whenHydrated();
      const { stores } = await api<{ stores: { name: string; rev: number }[] }>('GET', '/sync');
      await syncStores(syncable(), new Map(stores.map((s) => [s.name, s.rev])));
      saveCloud({ status: 'idle', lastSyncAt: now(), error: null });
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        saveCloud({ status: 'error', error: 'Signed out on the server. Sign in again to keep syncing.' });
      } else {
        saveCloud({ status: 'error', error: err instanceof Error ? err.message : 'Sync failed.' });
      }
      return false;
    } finally {
      running = null;
      if (again) { again = false; void syncNow(); }
    }
  })();
  return running;
}

let photos: Promise<void> | null = null;
/**
 * Photos go after the records and on their own, so a slow or failing photo never holds up your
 * data. A device that gets a record before its photo is up asks for the photo again next time.
 */
export function syncPhotos(): Promise<void> {
  photos ??= syncMedia(syncable()).finally(() => { photos = null; });
  return photos;
}

/** Records, then photos. Settles when both are done. */
export async function syncNow(): Promise<boolean> {
  const ok = await syncRecords();
  if (ok) await syncPhotos();
  return ok;
}

let started = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const DEBOUNCE_MS = 4000;
const EVERY_MS = 2 * 60_000;

/** Sync a few seconds after any change, when the app comes back, and every 2 minutes while open. */
export function startCloudSync(): void {
  if (started) return;
  started = true;
  const soon = () => {
    if (!canSync()) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; void syncNow(); }, DEBOUNCE_MS);
  };
  for (const e of syncable()) e.subscribe(soon);
  AppState?.addEventListener?.('change', (s) => { if (s === 'active') void syncNow(); });
  setInterval(() => { void syncNow(); }, EVERY_MS);
  void syncNow();
}
