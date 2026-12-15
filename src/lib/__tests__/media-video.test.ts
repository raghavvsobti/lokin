import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { files, queueImages } from '../../../test/mocks';
import { commitDraft, importUri, pickMedia, pickMediaSome, pickPhotos, takePhoto, type MediaRef } from '../media';
import { clock } from '../time';

const MB = 1024 * 1024;
const T0 = Date.UTC(2026, 11, 10, 6, 30);
const DOC = `${Paths.document.uri.replace(/\/+$/, '')}/`;

function cacheFile(name: string, bytes = 1000): string {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
}
const mediaFiles = () => Object.keys(files()).filter((k) => k.startsWith(`${DOC}media/`)).map((k) => k.slice(DOC.length));
const photo = (uri: string, extra: Record<string, unknown> = {}) => ({ uri, type: 'image', width: 800, height: 600, fileName: 'IMG_1.jpg', mimeType: 'image/jpeg', ...extra });
const video = (uri: string, extra: Record<string, unknown> = {}) => ({ uri, type: 'video', width: 1920, height: 1080, duration: 42_000, fileName: 'clip.mp4', mimeType: 'video/mp4', fileSize: 5000, ...extra });
const picked = (...assets: Record<string, unknown>[]) => ({ canceled: false, assets });

beforeEach(() => {
  clock.set(T0);
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({ width: 800, height: 600, saveAsync: async () => ({ uri: cacheFile(`ImageManipulator/o-${Math.random()}.jpg`, 500), width: 800, height: 600 }) }),
    };
    return ctx;
  }) as unknown as typeof Manipulator.ImageManipulator.manipulate);
});
afterEach(() => { clock.set(null); jest.restoreAllMocks(); });

describe('MEDIA video and mixed picks', () => {
  it('MEDIA-01 a picked video is copied as is with its mime, size, dimensions and duration', async () => {
    queueImages(picked(video(cacheFile('ImagePicker/c.mp4', 5000))));
    const r = await pickMedia({ feature: 'memories' });
    if (!r.ok) throw new Error(r.reason);
    const [ref] = r.value;
    expect(ref).toMatchObject({ kind: 'video', mime: 'video/mp4', bytes: 5000, w: 1920, h: 1080, durationMs: 42_000, name: 'clip.mp4', createdAt: T0 });
    expect(ref.path).toBe(`media/memories/${ref.id}.mp4`);
    expect(mediaFiles()).toEqual([ref.path]);
    expect(Manipulator.ImageManipulator.manipulate).not.toHaveBeenCalled();
  });

  it('MEDIA-02 pickMedia asks for photos and videos together, up to max, default 10', async () => {
    await pickMedia({ feature: 'memories' });
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(expect.objectContaining({ mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, selectionLimit: 10 }));
    await pickMedia({ feature: 'memories', max: 3 });
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(expect.objectContaining({ selectionLimit: 3 }));
  });

  it('MEDIA-03 photos and videos picked together keep their order, photos are processed to JPEG', async () => {
    queueImages(picked(photo(cacheFile('a.jpg', 3000)), video(cacheFile('b.mov', 4000), { fileName: 'b.mov', mimeType: 'video/quicktime', fileSize: 4000 })));
    const r = await pickMedia({ feature: 'memories' });
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.map((x) => x.kind)).toEqual(['photo', 'video']);
    expect(r.value[0]).toMatchObject({ mime: 'image/jpeg', bytes: 500 });
    expect(r.value[1]).toMatchObject({ mime: 'video/quicktime', bytes: 4000 });
    expect(r.value[1].path.endsWith('.mov')).toBe(true);
  });

  it('MEDIA-04 a video over 200 MB is too big and nothing is kept, a video at the limit is fine', async () => {
    queueImages(picked(photo(cacheFile('a.jpg')), video(cacheFile('big.mp4'), { fileSize: 200 * MB + 1 })));
    expect(await pickMedia({ feature: 'memories' })).toEqual({ ok: false, reason: 'too-big' });
    expect(mediaFiles()).toEqual([]);
    expect(await importUri(cacheFile('big2.mp4', 10), { feature: 'memories', kind: 'video', mime: 'video/mp4' })).toMatchObject({ ok: true });
  });

  it('MEDIA-05 a dismissed picker is cancelled and a refused permission is denied', async () => {
    expect(await pickMedia({ feature: 'memories' })).toEqual({ ok: false, reason: 'cancelled' });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockRejectedValueOnce(new Error('Permission denied'));
    expect(await pickMedia({ feature: 'memories' })).toEqual({ ok: false, reason: 'denied' });
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    expect(await pickMedia({ feature: 'memories' })).toEqual({ ok: false, reason: 'io' });
  });

  it('MEDIA-06 a video whose mime is not video is unsupported', async () => {
    queueImages(picked(video(cacheFile('x.mp4'), { type: 'video', mimeType: 'application/pdf' })));
    const r = await pickMedia({ feature: 'memories' });
    expect(r).toEqual({ ok: false, reason: 'unsupported' });
  });

  it('MEDIA-07 pickMediaSome keeps the good files when one is too big', async () => {
    queueImages(picked(photo(cacheFile('a.jpg')), video(cacheFile('big.mp4'), { fileSize: 201 * MB }), video(cacheFile('ok.mp4', 2000), { fileSize: 2000 })));
    const r = await pickMediaSome({ feature: 'memories' });
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.map((x) => x.kind)).toEqual(['photo', 'video']);
    expect(r.failed).toBe(1);
    expect(r.picked).toBe(3);
    queueImages(picked(video(cacheFile('big2.mp4'), { fileSize: 201 * MB })));
    expect(await pickMediaSome({ feature: 'memories' })).toEqual({ ok: false, reason: 'too-big' });
    expect(await pickMediaSome({ feature: 'memories' })).toEqual({ ok: false, reason: 'cancelled' });
  });

  it('MEDIA-08 importUri with kind video guesses the mime from the extension', async () => {
    const r = await importUri(cacheFile('Rec/v.mp4', 100), { feature: 'memories', kind: 'video' });
    if (!r.ok) throw new Error(r.reason);
    expect(r.value.mime).toBe('video/mp4');
  });

  it('MEDIA-09 a draft video is kept in the draft and committed with its fields', async () => {
    queueImages(picked(video(cacheFile('d.mp4', 100), { fileSize: 100 })));
    const r = await pickMedia({ feature: 'memories', draftId: 'd1' });
    if (!r.ok) throw new Error(r.reason);
    expect(r.value[0].path.startsWith('media/tmp/d1/')).toBe(true);
    const out = await commitDraft('d1');
    const ref = out[r.value[0].id] as MediaRef;
    expect(ref).toMatchObject({ kind: 'video', durationMs: 42_000 });
    expect(ref.path).toBe(`media/memories/${ref.id}.mp4`);
  });
});

describe('MEDIA square crop', () => {
  it('MEDIA-10 crop square asks the picker to edit with a 1:1 aspect and a single pick', async () => {
    await pickPhotos({ feature: 'squad', max: 1, crop: 'square' });
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1], allowsMultipleSelection: false, mediaTypes: ['images'] }));
  });
  it('MEDIA-11 without crop the picker is not asked to edit', async () => {
    await pickPhotos({ feature: 'squad', max: 1 });
    expect((ImagePicker.launchImageLibraryAsync as jest.Mock).mock.lastCall[0]).not.toHaveProperty('allowsEditing', true);
  });
  it('MEDIA-12 takePhoto with crop square asks the camera to crop too', async () => {
    queueImages(picked(photo(cacheFile('cam.jpg'))));
    const r = await takePhoto({ feature: 'squad', crop: 'square' });
    expect(r.ok).toBe(true);
    expect(ImagePicker.launchCameraAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1] }));
  });
});
