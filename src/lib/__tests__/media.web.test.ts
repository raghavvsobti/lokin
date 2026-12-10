import * as Manipulator from 'expo-image-manipulator';
import { createWebBackend, idbKv, type BlobKv } from '../media-fs.web';

/** The few IndexedDB calls `idbKv` makes, over a Map that outlives "reloads" like a real database. */
function fakeIndexedDb() {
  const data = new Map<string, Blob>();
  const request = <T>(value: () => T): IDBRequest<T> => {
    const req = {} as { result: T; onsuccess: () => void; onerror: () => void };
    queueMicrotask(() => { req.result = value(); req.onsuccess(); });
    return req as unknown as IDBRequest<T>;
  };
  const objectStore = {
    get: (k: string) => request(() => data.get(k)),
    put: (v: Blob, k: string) => request(() => { data.set(k, v); return k; }),
    delete: (k: string) => request(() => { data.delete(k); }),
    getAllKeys: () => request(() => [...data.keys()]),
  };
  const db = { createObjectStore: jest.fn(), transaction: () => ({ objectStore: () => objectStore }) };
  const opens: string[] = [];
  return {
    data, opens,
    api: {
      open: (name: string) => {
        opens.push(name);
        const req = {} as { result: unknown; onupgradeneeded: () => void; onsuccess: () => void };
        queueMicrotask(() => { req.result = db; req.onupgradeneeded?.(); req.onsuccess(); });
        return req;
      },
    },
  };
}

const idb = fakeIndexedDb();
const JPEG = 'data:image/jpeg;base64,/9j/2wBD';

/** The browser's fetch for the two kinds of URL the tests use. The jest runtime's own fetch polyfill cannot read data URLs. */
const browserFetch = async (url: string) => {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/.exec(url);
  if (m) return { ok: true, blob: async () => new Blob([m[2] ? Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0)) : decodeURIComponent(m[3])], { type: m[1] }) };
  if (url.startsWith('blob:')) return { ok: true, blob: async () => new Blob(['x']) };
  return { ok: false, blob: async () => new Blob([]) };
};

let blobCount = 0;
beforeEach(() => {
  // The jest runtime has no native blob module, so give URL the two browser calls.
  jest.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:http://localhost/${++blobCount}`);
  jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  jest.spyOn(globalThis, 'fetch').mockImplementation(browserFetch as unknown as typeof fetch);
  idb.data.clear();
  idb.opens.length = 0;
  (globalThis as unknown as { indexedDB: unknown }).indexedDB = idb.api;
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({ width: 40, height: 30, saveAsync: async () => ({ uri: JPEG, width: 40, height: 30 }) }),
    };
    return ctx;
  }) as unknown as typeof Manipulator.ImageManipulator.manipulate);
});
afterEach(() => jest.restoreAllMocks());

/** A fresh copy of media.ts over a fresh web backend, as after a page reload. */
function loadMedia(): typeof import('../media') {
  let mod: typeof import('../media') | undefined;
  jest.isolateModules(() => {
    jest.doMock('../media-fs', () => jest.requireActual('../media-fs.web'));
    mod = require('../media');
  });
  jest.dontMock('../media-fs');
  return mod as typeof import('../media');
}

describe('FOUND-Media web', () => {
  it('FOUND-Media-09 an import survives a reload and uriOf gives a working blob URL', async () => {
    const before = loadMedia();
    const r = await before.importUri(JPEG, { feature: 'wardrobe', kind: 'photo' });
    if (!r.ok) throw new Error(r.reason);
    expect(before.uriOf(r.value)).toMatch(/^blob:/);
    expect(idb.opens).toEqual(['lokin-media']);

    const after = loadMedia();
    expect(after.uriOf(r.value)).toBe('');
    expect(await after.mediaExists(r.value)).toBe(true);
    const url = after.uriOf(r.value);
    expect(url).toMatch(/^blob:/);
    expect(r.value.bytes).toBe(6);
    expect(r.value).toMatchObject({ path: expect.stringMatching(/^media\/wardrobe\/.+\.jpg$/), w: 40, h: 30, mime: 'image/jpeg' });
  });
  it('FOUND-Media-26 drafts commit, discard, sweep and wipe on the web too', async () => {
    const m = loadMedia();
    const add = async (draftId?: string) => {
      const r = await m.importUri(JPEG, { feature: 'notes', kind: 'photo', draftId });
      if (!r.ok) throw new Error(r.reason);
      return r.value;
    };
    const a = await add('d1');
    expect(a.path).toBe(`media/tmp/d1/${a.id}.jpg`);
    const done = await m.commitDraft('d1');
    expect(done[a.id].path).toBe(`media/notes/${a.id}.jpg`);
    expect(await m.mediaExists(done[a.id])).toBe(true);
    expect(await m.mediaExists(a)).toBe(false);
    const b = await add('d2');
    await m.discardDraft('d2');
    expect(await m.mediaExists(b)).toBe(false);
    expect(await m.mediaUsage()).toEqual({ notes: done[a.id].bytes });
    await m.removeMedia(done[a.id]);
    expect(await m.mediaExists(done[a.id])).toBe(false);
    await add();
    await m.wipeMedia();
    expect(await m.mediaUsage()).toEqual({});
  });
  it('FOUND-Media-27 a missing source is io and free space comes from the storage estimate', async () => {
    const m = loadMedia();
    expect(await m.importUri('data:,', { feature: 'notes', kind: 'file' })).toMatchObject({ ok: true });
    const bad = await m.importUri('http://127.0.0.1:1/none.pdf', { feature: 'notes', kind: 'file' });
    expect(bad).toEqual({ ok: false, reason: 'io' });
    Object.defineProperty(globalThis.navigator, 'storage', { value: { estimate: async () => ({ quota: 60 * 1024 * 1024, usage: 20 * 1024 * 1024 }) }, configurable: true });
    try {
      expect(await m.importUri(JPEG, { feature: 'notes', kind: 'file' })).toEqual({ ok: false, reason: 'no-space' });
    } finally {
      Reflect.deleteProperty(globalThis.navigator, 'storage');
    }
  });
});

describe('FOUND-Media web store', () => {
  it('FOUND-Media-28 the blob store keeps, lists and removes by key', async () => {
    const kv: BlobKv = idbKv();
    await kv.set('media/a/1.jpg', new Blob(['abc']));
    expect(await kv.keys()).toEqual(['media/a/1.jpg']);
    expect(await (await kv.get('media/a/1.jpg'))?.text()).toBe('abc');
    await kv.delete('media/a/1.jpg');
    expect(await kv.get('media/a/1.jpg')).toBeUndefined();
    const b = createWebBackend(kv);
    await b.writeText('media/tmp/x/draft.json', '{"a":1}');
    expect(await b.readText('media/tmp/x/draft.json')).toBe('{"a":1}');
    expect(await b.readText('media/none')).toBeNull();
    expect(await b.list()).toEqual([{ path: 'media/tmp/x/draft.json', bytes: 7 }]);
  });
});
