import { create } from 'zustand';

import { useSettings } from '../settings';
import { storage } from '../storage';
import type { CloudUser } from './api';
import { cloudConfigured } from './api';

/** What this phone knows about its last sync of each store: the server revision and what was sent. */
export type StoreMeta = { rev: number; hash: string };

export type CloudState = {
  user: CloudUser | null;
  meta: Record<string, StoreMeta>;
  /** Photo paths this phone has confirmed are on the server, so `media.ts` does not check them again. */
  media: Record<string, true>;
  lastSyncAt: number | null;
  status: 'idle' | 'syncing' | 'error';
  error: string | null;
};

const KEY = 'lokin.cloud.state';
/** Bumped when photo storage moves. A phone on an older number sends every photo it holds once more. */
export const MEDIA_EPOCH = 2;
const blank = (): CloudState => ({ user: null, meta: {}, media: {}, lastSyncAt: null, status: 'idle', error: null });

/**
 * Account and sync bookkeeping. Kept apart from the feature stores on purpose: it is about this
 * phone, never synced, and it outlives "Erase this phone" only as long as the session does.
 */
export const useCloud = create<CloudState>(() => blank());

let loaded: Promise<void> | null = null;
export function loadCloud(): Promise<void> {
  loaded ??= storage.get(KEY).then((raw) => {
    if (!raw) return;
    try {
      const s = JSON.parse(raw) as Partial<CloudState> & { mediaEpoch?: number };
      // Photos ticked off under the old storage are not in the new one: untick them all, once.
      useCloud.setState({ user: s.user ?? null, meta: s.meta ?? {}, media: s.mediaEpoch === MEDIA_EPOCH ? s.media ?? {} : {}, lastSyncAt: s.lastSyncAt ?? null });
    } catch { /* a broken file means a fresh sync */ }
  }, () => undefined);
  return loaded;
}

export function saveCloud(p: Partial<CloudState>): void {
  useCloud.setState(p);
  const { user, meta, media, lastSyncAt } = useCloud.getState();
  void storage.set(KEY, JSON.stringify({ user, meta, media, lastSyncAt, mediaEpoch: MEDIA_EPOCH }));
}

export function resetCloud(): void {
  useCloud.setState(blank());
  void storage.remove(KEY);
}

/** Tests only. */
export function __resetCloudForTests(): void {
  loaded = null;
  useCloud.setState(blank());
}

/** True when this phone may sync: signed in to an account, the server is set up, and not showing sample data. */
export function canSync(): boolean {
  return cloudConfigured() && !!useCloud.getState().user && !useSettings.getState().demo;
}
