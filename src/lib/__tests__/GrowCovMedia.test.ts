import { File, Paths } from 'expo-file-system';
import { files, setFreeSpace } from '../../../test/mocks';
import { commitDraft, discardDraft, importUri, mediaExists, sweepMedia, uriOf, type MediaRef } from '../media';
import { createWebBackend, type BlobKv } from '../media-fs.web';
import { registry, type StoreEntry } from '../registry';
import { clock } from '../time';

const MB = 1024 * 1024;
const DOC = `${Paths.document.uri.replace(/\/+$/, '')}/`;
const T0 = Date.UTC(2026, 11, 10, 6, 30);

function cacheFile(name: string, bytes = 1000): string {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
}
const mediaFiles = () => Object.keys(files()).filter((k) => k.startsWith(`${DOC}media/`)).map((k) => k.slice(DOC.length));
const entry = (refs: MediaRef[]) => ({ mediaRefs: () => refs, hydrated: () => true, health: () => 'ok' }) as unknown as StoreEntry;
const audioRef = async (name: string, opts: { draftId?: string; bytes?: number } = {}): Promise<MediaRef> => {
  const r = await importUri(cacheFile(`Doc/${name}`, opts.bytes ?? 100), { feature: 'zen', kind: 'audio', draftId: opts.draftId });
  if (!r.ok) throw new Error(r.reason);
  return r.value;
};

beforeEach(() => { clock.set(T0); });
afterEach(() => { clock.set(null); jest.restoreAllMocks(); });

describe('GROW media module', () => {
  it('GROW-Media-01 an imported file lands in media/zen after commitDraft, with a relative path', async () => {
    const tmp = await audioRef('calm.mp3', { draftId: 'zen-d1' });
    expect(tmp.path).toBe(`media/tmp/zen-d1/${tmp.id}.mp3`);
    const done = await commitDraft('zen-d1');
    const ref = done[tmp.id];
    expect(ref.path).toBe(`media/zen/${tmp.id}.mp3`);
    expect(ref.path.startsWith('/')).toBe(false);
    expect(ref.path).not.toMatch(/cache|file:/);
    expect(await mediaExists(ref)).toBe(true);
    expect(await mediaExists(tmp)).toBe(false);
    expect(uriOf(ref)).toBe(`${DOC}${ref.path}`);
  });

  it('GROW-Media-03 discarding a draft removes both temp files and commits nothing', async () => {
    const a = await audioRef('a.mp3', { draftId: 'zen-d2' });
    const b = await audioRef('b.mp3', { draftId: 'zen-d2' });
    expect(await mediaExists(a)).toBe(true);
    expect(await mediaExists(b)).toBe(true);
    await discardDraft('zen-d2');
    expect(await mediaExists(a)).toBe(false);
    expect(await mediaExists(b)).toBe(false);
    expect(mediaFiles()).toEqual([]);
    expect(Object.keys(await commitDraft('zen-d2'))).toEqual([]);
    expect(mediaFiles().filter((p) => p.startsWith('media/zen/'))).toEqual([]);
  });

  it('GROW-Media-05 sweep deletes an orphan and a draft older than 24 hours and keeps what a record uses', async () => {
    const used = await audioRef('used.mp3');
    const orphan = await audioRef('orphan.mp3');
    clock.set(T0 - 25 * 3_600_000);
    const old = await audioRef('old.mp3', { draftId: 'zen-old' });
    clock.set(T0);
    jest.spyOn(registry, 'list').mockReturnValue([entry([used])]);
    await sweepMedia(T0);
    const left = mediaFiles();
    expect(left).toContain(used.path);
    expect(left).not.toContain(orphan.path);
    expect(left).not.toContain(old.path);
  });

  it('GROW-Media-08 with free space under the size plus 50 MB the import fails with no-space and writes nothing', async () => {
    setFreeSpace(10 * MB + 40 * MB);
    const r = await importUri(cacheFile('Doc/big.mp3', 10 * MB), { feature: 'zen', kind: 'audio' });
    expect(r).toEqual({ ok: false, reason: 'no-space' });
    expect(mediaFiles()).toEqual([]);
  });

  it('GROW-Media-09 a file written before its record existed is removed by the next launch sweep', async () => {
    const crashed = await audioRef('crash.mp3');
    expect(mediaFiles()).toContain(crashed.path);
    jest.spyOn(registry, 'list').mockReturnValue([entry([])]);
    await sweepMedia(T0 + 60_000);
    expect(mediaFiles()).not.toContain(crashed.path);
  });

  it('GROW-Media-10 the web adapter keeps a file across a reload and resolves a blob URL', async () => {
    const data = new Map<string, Blob>();
    const kv: BlobKv = {
      get: async (k) => data.get(k), set: async (k, b) => { data.set(k, b); }, delete: async (k) => { data.delete(k); }, keys: async () => [...data.keys()],
    };
    let n = 0;
    jest.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:http://localhost/${++n}`);
    jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    jest.spyOn(globalThis, 'fetch').mockImplementation((async () => ({ ok: true, blob: async () => new Blob(['voice']) })) as unknown as typeof fetch);
    const before = createWebBackend(kv);
    await before.put('data:audio/mpeg;base64,AAA', 'media/zen/a.mp3', 'copy');
    expect(before.uri('media/zen/a.mp3')).toMatch(/^blob:/);
    const after = createWebBackend(kv); // a page reload: new backend, same IndexedDB
    expect(after.uri('media/zen/a.mp3')).toBe('');
    expect(await after.exists('media/zen/a.mp3')).toBe(true);
    expect(after.uri('media/zen/a.mp3')).toMatch(/^blob:/);
  });
});

