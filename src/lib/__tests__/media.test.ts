import { Directory, File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { files, queueDocuments, queueImages, setFreeSpace } from '../../../test/mocks';
import {
  commitDraft, discardDraft, importUri, mediaExists, mediaUsage, pickAudio, pickFile, pickPhotos, removeMedia,
  sweepMedia, takePhoto, uriOf, wipeMedia, type MediaRef,
} from '../media';
import { registry, type StoreEntry } from '../registry';
import { clock } from '../time';

const MB = 1024 * 1024;
const DOC = `${Paths.document.uri.replace(/\/+$/, '')}/`;
const T0 = Date.UTC(2026, 11, 10, 6, 30);

/** A file in the fake cache folder, like the system pickers leave behind. */
function cacheFile(name: string, bytes = 1000): string {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
}
const mediaFiles = () => Object.keys(files()).filter((k) => k.startsWith(`${DOC}media/`)).map((k) => k.slice(DOC.length));
const cacheFiles = () => Object.keys(files()).filter((k) => k.includes('/cache/'));
const asset = (uri: string, extra: Record<string, unknown> = {}) => ({ uri, width: 800, height: 600, fileName: 'IMG_1.jpg', mimeType: 'image/jpeg', ...extra });
const picked = (...assets: Record<string, unknown>[]) => ({ canceled: false, assets });

type Resize = { width?: number; height?: number };
/** Replaces the image manipulator: records resize calls and writes the output where the real one does. */
function fakeManipulator(src: { w: number; h: number }, opts: { fail?: boolean } = {}) {
  const resizes: Resize[] = [];
  let n = 0;
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    let size = { ...src };
    const ctx = {
      resize(r: Resize) {
        resizes.push(r);
        size = r.width ? { w: r.width, h: Math.round((src.h * r.width) / src.w) } : { h: r.height as number, w: Math.round((src.w * (r.height as number)) / src.h) };
        return ctx;
      },
      renderAsync: async () => {
        if (opts.fail) throw new Error('decode failed');
        return {
          width: size.w, height: size.h,
          saveAsync: async () => ({ uri: cacheFile(`ImageManipulator/out-${n++}.jpg`, 500), width: size.w, height: size.h }),
        };
      },
    };
    return ctx;
  }) as unknown as typeof Manipulator.ImageManipulator.manipulate);
  return resizes;
}

const entry = (refs: MediaRef[], hydrated = true, health: ReturnType<StoreEntry['health']> = 'ok') =>
  ({ mediaRefs: () => refs, hydrated: () => hydrated, health: () => health }) as unknown as StoreEntry;
const referencing = (...refs: MediaRef[]) => jest.spyOn(registry, 'list').mockReturnValue([entry(refs)]);

beforeEach(() => { clock.set(T0); fakeManipulator({ w: 800, h: 600 }); });
afterEach(() => { clock.set(null); jest.restoreAllMocks(); });

describe('FOUND-Media photos', () => {
  it('FOUND-Media-01 a picked photo is copied into media/<feature>/ as a relative ref', async () => {
    const src = cacheFile('ImagePicker/a.jpg', 4000);
    queueImages(picked(asset(src)));
    const r = await pickPhotos({ feature: 'wardrobe' });
    if (!r.ok) throw new Error(r.reason);
    const [ref] = r.value;
    expect(ref.path).toBe(`media/wardrobe/${ref.id}.jpg`);
    expect(ref).toMatchObject({ kind: 'photo', mime: 'image/jpeg', w: 800, h: 600, name: 'IMG_1.jpg', createdAt: T0 });
    expect(ref.bytes).toBe(500);
    expect(mediaFiles()).toEqual([ref.path]);
    expect(cacheFiles()).toEqual([]);
    expect(await mediaExists(ref)).toBe(true);
    expect(uriOf(ref)).toBe(`${DOC}${ref.path}`);
  });
  it('FOUND-Media-02 a dismissed picker is cancelled', async () => {
    expect(await pickPhotos({ feature: 'wardrobe' })).toEqual({ ok: false, reason: 'cancelled' });
    expect(mediaFiles()).toEqual([]);
  });
  it('FOUND-Media-03 a camera denied for good is blocked, and one that can be asked again is denied', async () => {
    const perm = jest.spyOn(ImagePicker, 'requestCameraPermissionsAsync');
    perm.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false } as ImagePicker.PermissionResponse);
    expect(await takePhoto({ feature: 'notes' })).toEqual({ ok: false, reason: 'blocked' });
    perm.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true } as ImagePicker.PermissionResponse);
    expect(await takePhoto({ feature: 'notes' })).toEqual({ ok: false, reason: 'denied' });
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });
  it('FOUND-Media-04 a 4,000 by 3,000 photo is stored at 1,600 by 1,200', async () => {
    const resizes = fakeManipulator({ w: 4000, h: 3000 });
    queueImages(picked(asset(cacheFile('ImagePicker/big.jpg'), { width: 4000, height: 3000 })));
    const r = await pickPhotos({ feature: 'wardrobe' });
    if (!r.ok) throw new Error(r.reason);
    expect(resizes).toEqual([{ width: 1600 }]);
    expect([r.value[0].w, r.value[0].h]).toEqual([1600, 1200]);
  });
  it('FOUND-Media-05 too little free space writes nothing', async () => {
    const src = cacheFile('ImagePicker/a.jpg', 2 * MB);
    setFreeSpace(2 * MB + 50 * MB - 1);
    const r = await importUri(src, { feature: 'wardrobe', kind: 'photo' });
    expect(r).toEqual({ ok: false, reason: 'no-space' });
    expect(mediaFiles()).toEqual([]);
    setFreeSpace(2 * MB + 50 * MB);
    expect((await importUri(src, { feature: 'wardrobe', kind: 'photo' })).ok).toBe(true);
  });
  it('FOUND-Media-06 a draft is discarded whole or committed into its feature', async () => {
    const draftId = 'draft-1';
    const add = async (n: string) => {
      const r = await importUri(cacheFile(`p/${n}.jpg`), { feature: 'notes', kind: 'photo', draftId });
      if (!r.ok) throw new Error(r.reason);
      return r.value;
    };
    const a = await add('a');
    const b = await add('b');
    expect(a.path).toBe(`media/tmp/${draftId}/${a.id}.jpg`);
    expect(mediaFiles().filter((p) => p.endsWith('.jpg')).sort()).toEqual([a.path, b.path].sort());
    await discardDraft(draftId);
    expect(mediaFiles()).toEqual([]);

    const c = await add('c');
    const d = await add('d');
    const done = await commitDraft(draftId);
    expect(Object.keys(done).sort()).toEqual([c.id, d.id].sort());
    expect(done[c.id]).toMatchObject({ id: c.id, path: `media/notes/${c.id}.jpg`, kind: 'photo', w: 800, bytes: 500 });
    expect(mediaFiles().sort()).toEqual([`media/notes/${c.id}.jpg`, `media/notes/${d.id}.jpg`].sort());
    expect(await mediaExists(done[c.id])).toBe(true);
    expect(await commitDraft(draftId)).toEqual({});
  });
  it('FOUND-Media-08 removing a missing file resolves', async () => {
    const ghost: MediaRef = { id: 'x', path: 'media/notes/x.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 1, createdAt: T0 };
    await expect(removeMedia(ghost)).resolves.toBeUndefined();
    await expect(removeMedia([ghost, ghost])).resolves.toBeUndefined();
    await expect(removeMedia([])).resolves.toBeUndefined();
    expect(await mediaExists(ghost)).toBe(false);
  });
  it('FOUND-Media-11 small photos are re-encoded without resizing, portraits resize by height', async () => {
    const small = fakeManipulator({ w: 800, h: 600 });
    expect((await importUri(cacheFile('s.jpg'), { feature: 'notes', kind: 'photo' })).ok).toBe(true);
    expect(small).toEqual([]);
    const tall = fakeManipulator({ w: 3000, h: 4000 });
    queueImages(picked(asset(cacheFile('t.jpg'), { width: 3000, height: 4000 })));
    const r = await pickPhotos({ feature: 'notes' });
    if (!r.ok) throw new Error(r.reason);
    expect(tall).toEqual([{ height: 1600 }]);
    expect([r.value[0].w, r.value[0].h]).toEqual([1200, 1600]);
  });
  it('FOUND-Media-12 pickPhotos asks the system picker for images only, with no library permission', async () => {
    queueImages(picked(asset(cacheFile('1.jpg')), asset(cacheFile('2.jpg'))));
    const r = await pickPhotos({ feature: 'notes', max: 5 });
    expect(r.ok && r.value.length).toBe(2);
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5 }));
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
    queueImages(picked(asset(cacheFile('3.jpg'))));
    await pickPhotos({ feature: 'notes' });
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsMultipleSelection: false }));
  });
  it('FOUND-Media-13 a photo over 25 MB is too big, a failed decode is io, and a missing file is io', async () => {
    expect(await importUri(cacheFile('big.jpg', 25 * MB + 1), { feature: 'notes', kind: 'photo' })).toEqual({ ok: false, reason: 'too-big' });
    fakeManipulator({ w: 10, h: 10 }, { fail: true });
    expect(await importUri(cacheFile('bad.jpg'), { feature: 'notes', kind: 'photo' })).toEqual({ ok: false, reason: 'io' });
    expect(await importUri(`${Paths.cache.uri}/nope.jpg`, { feature: 'notes', kind: 'photo' })).toEqual({ ok: false, reason: 'io' });
    expect(mediaFiles()).toEqual([]);
  });
  it('FOUND-Media-14 one bad photo in a batch leaves no files behind', async () => {
    queueImages(picked(asset(cacheFile('ok.jpg')), asset(`${Paths.cache.uri}/missing.jpg`)));
    expect(await pickPhotos({ feature: 'notes', max: 2 })).toEqual({ ok: false, reason: 'io' });
    expect(mediaFiles()).toEqual([]);
  });
  it('FOUND-Media-15 a photo that is not an image is unsupported', async () => {
    expect(await importUri(cacheFile('x.pdf'), { feature: 'notes', kind: 'photo', mime: 'application/pdf' })).toEqual({ ok: false, reason: 'unsupported' });
  });
  it('FOUND-Media-16 takePhoto stores the shot after permission', async () => {
    queueImages(picked(asset(cacheFile('Camera/c.jpg'))));
    const r = await takePhoto({ feature: 'notes' });
    expect(r.ok && r.value.path).toMatch(/^media\/notes\/.+\.jpg$/);
    expect(await takePhoto({ feature: 'notes' })).toEqual({ ok: false, reason: 'cancelled' });
  });
  it('FOUND-Media-17 ids are unique and unsafe feature or draft names are refused', async () => {
    const a = await importUri(cacheFile('a.jpg'), { feature: 'notes', kind: 'photo' });
    const b = await importUri(cacheFile('b.jpg'), { feature: 'notes', kind: 'photo' });
    expect(a.ok && b.ok && a.value.id !== b.value.id).toBe(true);
    expect(await importUri(cacheFile('c.jpg'), { feature: '../etc', kind: 'photo' })).toEqual({ ok: false, reason: 'io' });
    expect(await importUri(cacheFile('d.jpg'), { feature: 'notes', kind: 'photo', draftId: 'a/b' })).toEqual({ ok: false, reason: 'io' });
    await expect(commitDraft('../x')).rejects.toThrow();
  });
});

describe('FOUND-Media files and audio', () => {
  it('FOUND-Media-18 pickFile keeps the name and extension and checks the type', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('DocumentPicker/lease.pdf', 3000), name: 'Lease 2026.pdf', mimeType: 'application/pdf', size: 3000 }] });
    const r = await pickFile({ feature: 'vault', types: ['application/pdf'] });
    if (!r.ok) throw new Error(r.reason);
    expect(r.value).toMatchObject({ kind: 'file', mime: 'application/pdf', bytes: 3000, name: 'Lease 2026.pdf', path: `media/vault/${r.value.id}.pdf` });
    expect(cacheFiles()).toEqual([]);
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('DocumentPicker/x.txt'), name: 'x.txt', mimeType: 'text/plain', size: 10 }] });
    expect(await pickFile({ feature: 'vault', types: ['application/pdf', 'image/*'] })).toEqual({ ok: false, reason: 'unsupported' });
    expect(await pickFile({ feature: 'vault', types: ['application/pdf'] })).toEqual({ ok: false, reason: 'cancelled' });
  });
  it('FOUND-Media-19 files over 50 MB and audio over 500 MB are too big', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('d.pdf'), name: 'd.pdf', mimeType: 'application/pdf', size: 50 * MB + 1 }] });
    expect(await pickFile({ feature: 'vault', types: ['application/pdf'] })).toEqual({ ok: false, reason: 'too-big' });
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('a.m4a'), name: 'a.m4a', mimeType: 'audio/mp4', size: 500 * MB + 1 }] });
    expect(await pickAudio({ feature: 'zen' })).toEqual({ ok: false, reason: 'too-big' });
    expect(mediaFiles()).toEqual([]);
  });
  it('FOUND-Media-20 pickAudio stores audio under the feature', async () => {
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('a.m4a', 2000), name: 'rain.m4a', mimeType: 'audio/mp4', size: 2000 }] });
    const r = await pickAudio({ feature: 'zen' });
    if (!r.ok) throw new Error(r.reason);
    expect(r.value).toMatchObject({ kind: 'audio', mime: 'audio/mp4', bytes: 2000, name: 'rain.m4a', path: `media/zen/${r.value.id}.m4a` });
    expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  });
  it('FOUND-Media-21 importUri guesses the mime from the extension and cleans odd extensions', async () => {
    const r = await importUri(cacheFile('rec.MP3'), { feature: 'zen', kind: 'audio' });
    expect(r.ok && [r.value.mime, r.value.path.endsWith('.mp3')]).toEqual(['audio/mpeg', true]);
    const odd = await importUri(cacheFile('weird.t@r.gz'), { feature: 'vault', kind: 'file' });
    expect(odd.ok && [odd.value.mime, odd.value.path.endsWith('.gz')]).toEqual(['application/octet-stream', true]);
    const none = await importUri(cacheFile('noext'), { feature: 'vault', kind: 'file' });
    expect(none.ok && none.value.path.endsWith('.bin')).toBe(true);
  });
  it('FOUND-Media-22 a file that is not in the cache is copied and left alone', async () => {
    const f = new File(Paths.document, 'elsewhere/keep.pdf');
    f.create({ intermediates: true });
    f.write(new Uint8Array(10));
    const r = await importUri(f.uri, { feature: 'vault', kind: 'file', mime: 'application/pdf' });
    expect(r.ok).toBe(true);
    expect(new File(f.uri).exists).toBe(true);
  });
});

describe('FOUND-Media housekeeping', () => {
  const add = async (feature: string, bytes: number, draftId?: string): Promise<MediaRef> => {
    const r = await importUri(cacheFile(`s/${Math.random()}.pdf`, bytes), { feature, kind: 'file', mime: 'application/pdf', draftId });
    if (!r.ok) throw new Error(r.reason);
    return r.value;
  };
  it('FOUND-Media-07 sweepMedia removes orphans and stale drafts and keeps referenced files', async () => {
    const live = await add('vault', 10);
    const softDeleted = await add('vault', 10); // its record was deleted 10 days ago, so it is still in the store
    const orphan = await add('vault', 10);
    clock.set(T0 - 25 * 3_600_000);
    const stale = await add('vault', 10, 'old-draft');
    clock.set(T0 - 2 * 3_600_000);
    const fresh = await add('vault', 10, 'new-draft');
    clock.set(T0);
    referencing(live, softDeleted);
    const r = await sweepMedia(T0);
    expect(r).toEqual({ removed: 2 });
    const left = mediaFiles();
    expect(left).toEqual(expect.arrayContaining([live.path, softDeleted.path, fresh.path]));
    expect(left).not.toContain(orphan.path);
    expect(left).not.toContain(stale.path);
    expect(left.filter((p) => p.includes('old-draft'))).toEqual([]);
  });
  it('FOUND-Media-23 sweepMedia does not touch real files before the stores have loaded', async () => {
    const f = await add('vault', 10);
    jest.spyOn(registry, 'list').mockReturnValue([entry([], false)]);
    expect(await sweepMedia(T0)).toEqual({ removed: 0 });
    jest.spyOn(registry, 'list').mockReturnValue([]);
    expect(await sweepMedia(T0)).toEqual({ removed: 0 });
    expect(mediaFiles()).toContain(f.path);
  });
  it('FOUND-Media-07 sweepMedia keeps every file while a store is read-only or recovered', async () => {
    const f = await add('vault', 10);
    // A read-only store holds pre-migration data its media() may not understand, a recovered one lost its data
    // to a corrupt copy that may still refer to files. Either way an orphan sweep could delete real photos.
    jest.spyOn(registry, 'list').mockReturnValue([entry([]), entry([], true, 'readonly')]);
    expect(await sweepMedia(T0)).toEqual({ removed: 0 });
    jest.spyOn(registry, 'list').mockReturnValue([entry([], true, 'recovered')]);
    expect(await sweepMedia(T0)).toEqual({ removed: 0 });
    expect(mediaFiles()).toContain(f.path);
  });
  it('FOUND-Media-24 sweepMedia still clears stale drafts when the stores have not loaded', async () => {
    clock.set(T0 - 30 * 3_600_000);
    await add('vault', 10, 'old');
    clock.set(T0);
    jest.spyOn(registry, 'list').mockReturnValue([entry([], false)]);
    expect(await sweepMedia(T0)).toEqual({ removed: 1 });
  });
  it('FOUND-Media-10 usage by feature, then wipe', async () => {
    await add('vault', 100);
    await add('vault', 50);
    await add('zen', 700);
    await add('notes', 5, 'draft-x');
    expect(await mediaUsage()).toEqual({ vault: 150, zen: 700 });
    await wipeMedia();
    expect(mediaFiles()).toEqual([]);
    expect(await mediaUsage()).toEqual({});
    await expect(wipeMedia()).resolves.toBeUndefined();
  });
  it('FOUND-Media-25 removeMedia deletes only the given files', async () => {
    const a = await add('vault', 10);
    const b = await add('vault', 10);
    await removeMedia(a);
    expect(mediaFiles()).toEqual([b.path]);
    expect(new Directory(Paths.document, 'media/vault').exists).toBe(true);
  });
});
