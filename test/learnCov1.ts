/** Helpers for the LearnCov1 tests: a fake picked photo that really lands in the in-memory media folder. */
import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';

import { queueImages } from './mocks';

let n = 0;

function cacheFile(name: string, bytes = 1000): string {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
}

/** The next image library launch returns one photo. Call `jest.restoreAllMocks()` after the test. */
export function queuePhoto(): void {
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({ width: 800, height: 600, saveAsync: async () => ({ uri: cacheFile(`ImageManipulator/out-${n++}.jpg`, 500), width: 800, height: 600 }) }),
    };
    return ctx;
  }) as unknown as typeof Manipulator.ImageManipulator.manipulate);
  queueImages({ canceled: false, assets: [{ uri: cacheFile(`ImagePicker/p-${n++}.jpg`), width: 800, height: 600, fileName: 'IMG_1.jpg', mimeType: 'image/jpeg' }] });
}

/** Where the app stores its own files. */
export const documentDirectory = (): string => Paths.document.uri.replace(/\/+$/, '');
