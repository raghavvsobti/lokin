import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';

import { now } from './time';

/** The one door to persistent key value storage. P2 swaps the inside for SQLite. */
export type Storage = {
  get(key: string): Promise<string | null>;
  /** Debounced 300 ms per key. Resolves when the value is queued. */
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  keys(prefix: string): Promise<string[]>;
  /** Writes every pending value now. */
  flush(): Promise<void>;
};

const DEBOUNCE_MS = 300;
const ERROR_EVERY_MS = 60_000;

const pending = new Map<string, string>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const lastReported = new Map<string, number>();
const listeners = new Set<(key: string, err: unknown) => void>();

/** Listen for failed writes. Called at most once per key per minute. Returns an unsubscribe. */
export function onStorageError(fn: (key: string, err: unknown) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function report(key: string, err: unknown): void {
  const at = now();
  const last = lastReported.get(key);
  if (last !== undefined && at - last < ERROR_EVERY_MS) return;
  lastReported.set(key, at);
  listeners.forEach((fn) => fn(key, err));
}

function cancelTimer(key: string): void {
  const t = timers.get(key);
  if (t !== undefined) clearTimeout(t);
  timers.delete(key);
}

async function write(key: string): Promise<void> {
  cancelTimer(key);
  const value = pending.get(key);
  if (value === undefined) return;
  pending.delete(key);
  try {
    await AsyncStorage.setItem(key, value);
  } catch (err) {
    report(key, err);
  }
}

if (AppState && typeof AppState.addEventListener === 'function') {
  AppState.addEventListener('change', (s) => {
    if (s === 'background' || s === 'inactive') void storage.flush();
  });
}

/** The storage singleton. */
export const storage: Storage = {
  async get(key) {
    return pending.get(key) ?? AsyncStorage.getItem(key);
  },
  async set(key, value) {
    pending.set(key, value);
    cancelTimer(key);
    timers.set(key, setTimeout(() => void write(key), DEBOUNCE_MS));
  },
  async remove(key) {
    pending.delete(key);
    cancelTimer(key);
    await AsyncStorage.removeItem(key);
  },
  async keys(prefix) {
    const stored = await AsyncStorage.getAllKeys();
    return [...new Set([...stored, ...pending.keys()])].filter((k) => k.startsWith(prefix));
  },
  async flush() {
    await Promise.all([...pending.keys()].map(write));
  },
};

// Web has no app background event for a reload or a closed tab. Flush when the page hides, and
// expose the flush so e2e flows can land pending writes before they navigate.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('pagehide', () => void storage.flush());
  (window as unknown as { __betterishFlush?: () => Promise<void> }).__betterishFlush = () => storage.flush();
}
