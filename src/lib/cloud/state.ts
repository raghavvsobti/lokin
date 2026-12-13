import { create } from 'zustand';

import { storage } from '../storage';
import type { CloudUser } from './api';

/** What this phone knows about its last sync of each store: the server revision and what was sent. */
export type StoreMeta = { rev: number; hash: string };

export type CloudState = {
  user: CloudUser | null;
  meta: Record<string, StoreMeta>;
  lastSyncAt: number | null;
  status: 'idle' | 'syncing' | 'error';
  error: string | null;
};

const KEY = 'lokin.cloud.state';
const blank = (): CloudState => ({ user: null, meta: {}, lastSyncAt: null, status: 'idle', error: null });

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
      const s = JSON.parse(raw) as Partial<CloudState>;
      useCloud.setState({ user: s.user ?? null, meta: s.meta ?? {}, lastSyncAt: s.lastSyncAt ?? null });
    } catch { /* a broken file means a fresh sync */ }
  }, () => undefined);
  return loaded;
}

export function saveCloud(p: Partial<CloudState>): void {
  useCloud.setState(p);
  const { user, meta, lastSyncAt } = useCloud.getState();
  void storage.set(KEY, JSON.stringify({ user, meta, lastSyncAt }));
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
