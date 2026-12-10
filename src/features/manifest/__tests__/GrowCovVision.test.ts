import { Directory, File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import { files, queueImages } from '../../../../test/mocks';
import { mediaExists, pickPhotos, uriOf } from '@/lib/media';

type Size = { w: number; h: number };
/** An image manipulator that reports what it was asked to do and writes the output like the real one. */
function fakeManipulator(upright: Size) {
  const resizes: { width?: number; height?: number }[] = [];
  let n = 0;
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    let size = { ...upright };
    const ctx = {
      resize: (r: { width?: number; height?: number }) => {
        resizes.push(r);
        size = r.width ? { w: r.width, h: Math.round((upright.h * r.width) / upright.w) } : { h: r.height as number, w: Math.round((upright.w * (r.height as number)) / upright.h) };
        return ctx;
      },
      renderAsync: async () => ({
        width: size.w, height: size.h,
        saveAsync: async () => {
          const f = new File(Paths.cache, `ImageManipulator/out-${n++}.jpg`);
          f.create({ intermediates: true });
          f.write(new Uint8Array(30));
          return { uri: f.uri, width: size.w, height: size.h };
        },
      }),
    };
    return ctx;
  }) as unknown as typeof Manipulator.ImageManipulator.manipulate);
  return resizes;
}

const pickerFile = (name: string) => {
  const f = new File(Paths.cache, `ImagePicker/${name}`);
  f.create({ intermediates: true });
  f.write(new Uint8Array(300));
  return f.uri;
};
const mediaFiles = () => Object.keys(files()).filter((k) => k.includes('/media/'));

afterEach(() => jest.restoreAllMocks());

describe('GROW vision board pictures', () => {
  it('GROW-VisionBoard-03 a 4000 px photo is stored at 1600 px on its long edge in media/vision', async () => {
    const resizes = fakeManipulator({ w: 4000, h: 3000 });
    queueImages({ canceled: false, assets: [{ uri: pickerFile('big.jpg'), width: 4000, height: 3000, fileName: 'big.jpg', mimeType: 'image/jpeg' }] });
    const r = await pickPhotos({ feature: 'vision' });
    if (!r.ok) throw new Error(r.reason);
    expect(resizes).toEqual([{ width: 1600 }]);
    const [ref] = r.value;
    expect(Math.max(ref.w ?? 0, ref.h ?? 0)).toBeLessThanOrEqual(1600);
    expect(ref.path).toMatch(/^media\/vision\/.+\.jpg$/);
    expect(mediaFiles()).toHaveLength(1);
  });

  it('GROW-VisionBoard-05 after the cache folder is wiped the stored picture still resolves', async () => {
    fakeManipulator({ w: 800, h: 600 });
    queueImages({ canceled: false, assets: [{ uri: pickerFile('a.jpg'), width: 800, height: 600, fileName: 'a.jpg', mimeType: 'image/jpeg' }] });
    const r = await pickPhotos({ feature: 'vision' });
    if (!r.ok) throw new Error(r.reason);
    const [ref] = r.value;
    new Directory(Paths.cache).delete();
    expect(Object.keys(files()).filter((k) => k.includes('/cache/'))).toEqual([]);
    expect(await mediaExists(ref)).toBe(true);
    expect(new File(uriOf(ref)).exists).toBe(true);
    expect(ref.path).not.toMatch(/cache/);
  });

  it('GROW-VisionBoard-23 a photo the camera saved sideways is stored upright, from the re-encoded image', async () => {
    // EXIF says turned 90 degrees. The re-encode is upright, so it is portrait.
    fakeManipulator({ w: 3000, h: 4000 });
    queueImages({ canceled: false, assets: [{ uri: pickerFile('turned.jpg'), width: 3000, height: 4000, fileName: 'turned.jpg', mimeType: 'image/jpeg' }] });
    const r = await pickPhotos({ feature: 'vision' });
    if (!r.ok) throw new Error(r.reason);
    const [ref] = r.value;
    expect(ref.h).toBeGreaterThan(ref.w ?? 0);
    expect([ref.w, ref.h]).toEqual([1200, 1600]);
    // The original bytes (300) were not copied: the stored file is the 30 byte re-encode.
    expect(ref.bytes).toBe(30);
  });
});
