/**
 * Web version of `media-fs.ts` (D34): blobs live in IndexedDB (`lokin-media`) and `uri()` answers
 * with a cached blob URL. A blob is loaded into that cache by `put` and by `exists`.
 */
import type { FsEntry, MediaBackend } from './media-fs';

/** A key to blob store. IndexedDB in the browser, memory in tests. */
export type BlobKv = {
  get(key: string): Promise<Blob | undefined>;
  set(key: string, blob: Blob): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
};

const STORE = 'blobs';

const settle = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

/** IndexedDB database `name`, opened on first use. */
export function idbKv(name = 'lokin-media'): BlobKv {
  let opened: Promise<IDBDatabase> | null = null;
  const open = () => {
    opened ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return opened;
  };
  const store = async (mode: IDBTransactionMode) => (await open()).transaction(STORE, mode).objectStore(STORE);
  return {
    get: async (key) => (await settle((await store('readonly')).get(key))) as Blob | undefined,
    set: async (key, blob) => { await settle((await store('readwrite')).put(blob, key)); },
    delete: async (key) => { await settle((await store('readwrite')).delete(key)); },
    keys: async () => (await settle((await store('readonly')).getAllKeys())).map(String),
  };
}

/** The media backend over any blob store. */
export function createWebBackend(kv: BlobKv): MediaBackend {
  const urls = new Map<string, string>();
  const forget = (path: string) => {
    const url = urls.get(path);
    if (url) URL.revokeObjectURL(url);
    urls.delete(path);
  };
  const remember = (path: string, blob: Blob) => {
    forget(path);
    urls.set(path, URL.createObjectURL(blob));
  };
  const under = async (prefix: string) => (await kv.keys()).filter((k) => k.startsWith(prefix));
  return {
    async freeBytes() {
      const est = await globalThis.navigator?.storage?.estimate?.();
      return est?.quota !== undefined && est.usage !== undefined ? est.quota - est.usage : Number.MAX_SAFE_INTEGER;
    },
    async sizeOf(uri) {
      const res = await fetch(uri);
      if (!res.ok) throw new Error('MEDIA_MISSING');
      return (await res.blob()).size;
    },
    async put(from, path) {
      const res = await fetch(from);
      if (!res.ok) throw new Error('MEDIA_MISSING');
      const blob = await res.blob();
      await kv.set(path, blob);
      remember(path, blob);
      return blob.size;
    },
    async move(from, to) {
      const blob = await kv.get(from);
      if (!blob) throw new Error('MEDIA_MISSING');
      await kv.set(to, blob);
      await kv.delete(from);
      forget(from);
      remember(to, blob);
    },
    async remove(path) {
      await kv.delete(path);
      forget(path);
    },
    async removeDir(path) {
      for (const key of await under(`${path}/`)) {
        await kv.delete(key);
        forget(key);
      }
    },
    async exists(path) {
      const blob = await kv.get(path);
      if (blob && !urls.has(path)) remember(path, blob);
      return blob !== undefined;
    },
    writeText: (path, text) => kv.set(path, new Blob([text], { type: 'application/json' })),
    async readText(path) {
      return (await kv.get(path))?.text() ?? null;
    },
    async list() {
      const out: FsEntry[] = [];
      for (const key of await under('media/')) {
        const blob = await kv.get(key);
        if (blob) out.push({ path: key, bytes: blob.size });
      }
      return out;
    },
    uri: (path) => urls.get(path) ?? '',
    discardSource: async () => undefined,
    async readBytes(path) {
      const blob = await kv.get(path);
      return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
    },
    async putBytes(path, bytes, mime) {
      // A plain `Uint8Array` is a valid Blob part everywhere this runs; only the DOM lib's typing is overly strict about the buffer type.
      const blob = new Blob([bytes as BlobPart], { type: mime });
      await kv.set(path, blob);
      remember(path, blob);
    },
  };
}

/** Blobs in IndexedDB. */
export const backend: MediaBackend = createWebBackend(idbKv());
