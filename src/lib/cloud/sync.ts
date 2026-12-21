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
  // A store this phone never synced, still empty: take the account's copy as it is. A device joining
  // an account for the first time lets the account's settings win (its defaults are not choices);
  // records from both sides are still kept.
  const merged = !meta && e.isEmpty() ? remote.data : mergeStore(local, remote.data, meta ? changedHere : false);
  if (hashOf(merged) !== hashOf(local)) e.restore(merged);
  const after = e.snapshot();
  if (hashOf(after) !== hashOf(remote.data)) await pushOne(e, remote.rev, after);
  else saveCloud({ meta: { ...useCloud.getState().meta, [e.name]: { rev: remote.rev, hash: hashOf(after) } } });
}

let running: Promise<boolean> | null = null;
let again = false;

/** Pull what changed on the account, merge it in, push what changed here. One run at a time. */
export function syncNow(): Promise<boolean> {
  if (!canSync()) return Promise.resolve(false);
  if (running) { again = true; return running; }
  running = (async () => {
    saveCloud({ status: 'syncing', error: null });
    try {
      await registry.whenHydrated();
      const { stores } = await api<{ stores: { name: string; rev: number }[] }>('GET', '/sync');
      const revs = new Map(stores.map((s) => [s.name, s.rev]));
      // Photos go up before the records that point at them, so another device never pulls a
      // record whose photo is not on the server yet. The pass after the loop pulls down photos
      // for records that just arrived.
      await syncMedia(syncable());
      for (const e of syncable()) {
        if (e.health() === 'readonly') continue;
        await syncOne(e, revs.get(e.name));
      }
      await syncMedia(syncable());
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
