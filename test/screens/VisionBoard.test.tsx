import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as router from 'expo-router';
import VisionBoard from '@/app/VisionBoard';
import { empty, useManifest, type Picture } from '@/features/manifest/store';
import { create } from '@/lib/record';
import { ToastHost } from '@/ui';
import { advance, useTestClock } from '../clock';
import { files, queueImages } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const DOC = 'file:///document/';
const cacheFile = (name: string, bytes = 1000): string => {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
};
const mediaFiles = () => Object.keys(files()).filter((k) => k.includes('/media/')).map((k) => k);
const pic = (p: Partial<Picture> = {}): Picture =>
  create<Picture>({ title: 'Lisbon', area: 'Travel', media: null, legacyUri: null, missing: false, art: 'shoe', bg: '#fbe0e6', width: 300, height: 400, manifestationIds: [], sort: 0, ...p } as never);
const put = (...pictures: Picture[]) => useManifest.setState({ ...empty(), pictures });

beforeEach(() => {
  useTestClock('2026-12-10T12:00');
  useManifest.setState(empty());
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({});
  let n = 0;
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({ width: 800, height: 600, saveAsync: async () => ({ uri: cacheFile(`out-${n++}.jpg`, 500), width: 800, height: 600 }) }),
    };
    return ctx;
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

describe('VisionBoard', () => {
  it('GROW-VisionBoard-01 a fresh install shows the empty copy and no tiles', async () => {
    await renderScreen(<VisionBoard />);
    expect(screen.getByText('No pictures yet')).toBeTruthy();
    expect(screen.getAllByText('Add pictures').length).toBeGreaterThan(0);
  });

  it('GROW-VisionBoard-02 a filter with no pictures says so', async () => {
    put(pic());
    await renderScreen(<VisionBoard />);
    await fireEvent.press(screen.getByText('Home'));
    expect(screen.getByText('No home pictures yet.')).toBeTruthy();
  });

  it('GROW-VisionBoard-08 the area pills include Love', async () => {
    put(pic());
    await renderScreen(<VisionBoard />);
    for (const a of ['Body', 'Travel', 'Home', 'Work', 'Love']) expect(screen.getAllByText(a).length).toBeGreaterThan(0);
  });

  it('GROW-VisionBoard-14 the header says 1 picture', async () => {
    put(pic());
    await renderScreen(<VisionBoard />);
    expect(screen.getByText('1 picture. Look at it every morning')).toBeTruthy();
  });

  it('GROW-VisionBoard-14 the header says 2 pictures', async () => {
    put(pic(), pic({ sort: 1 }));
    await renderScreen(<VisionBoard />);
    expect(screen.getByText('2 pictures. Look at it every morning')).toBeTruthy();
  });

  it('GROW-VisionBoard-09 a tile opens a sheet where the title and area change', async () => {
    put(pic());
    await renderScreen(<VisionBoard />);
    await fireEvent.press(screen.getByLabelText('Lisbon, Travel, picture 1 of 1'));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Porto');
    await fireEvent.press(screen.getAllByText('Home').slice(-1)[0]);
    await fireEvent.press(screen.getByText('Save'));
    expect(useManifest.getState().pictures[0]).toMatchObject({ title: 'Porto', area: 'Home' });
  });

  it('GROW-VisionBoard-10 Remove asks first, hides the tile, and Undo brings it back', async () => {
    put(pic());
    await renderScreen(<><VisionBoard /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Lisbon, Travel, picture 1 of 1'));
    await fireEvent.press(screen.getByText('Remove'));
    expect(useManifest.getState().pictures[0].deletedAt).toBeNull();
    await fireEvent.press(screen.getAllByText('Remove').slice(-1)[0]);
    expect(useManifest.getState().pictures[0].deletedAt).not.toBeNull();
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useManifest.getState().pictures[0].deletedAt).toBeNull();
  });

  it('GROW-VisionBoard-12 the file is kept until the undo window passes, then deleted', async () => {
    queueImages({ canceled: false, assets: [{ uri: cacheFile('ImagePicker/a.jpg'), width: 800, height: 600, fileName: 'a.jpg', mimeType: 'image/jpeg' }] });
    await renderScreen(<><VisionBoard /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Add pictures'));
    await fireEvent.press(await screen.findByText('Add'));
    await waitFor(() => expect(useManifest.getState().pictures).toHaveLength(1));
    expect(mediaFiles().filter((k) => !k.includes('/tmp/'))).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText(/^My dream, /));
    await fireEvent.press(screen.getByText('Remove'));
    await fireEvent.press(screen.getAllByText('Remove').slice(-1)[0]);
    expect(mediaFiles().filter((k) => !k.includes('/tmp/'))).toHaveLength(1);
    await act(async () => { advance(10_500); });
    await waitFor(() => expect(mediaFiles().filter((k) => !k.includes('/tmp/'))).toHaveLength(0));
    expect(useManifest.getState().pictures).toHaveLength(0);
  });

  it('GROW-VisionBoard-13 a picture whose file is gone shows Photo missing, not a blank', async () => {
    put(pic({ art: null, media: { id: 'x', path: 'media/vision/x.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 5, createdAt: 1 } }));
    await renderScreen(<VisionBoard />);
    expect(await screen.findByText('Photo missing')).toBeTruthy();
  });

  it('GROW-VisionBoard-17 there is no wallpaper button', async () => {
    put(pic());
    await renderScreen(<VisionBoard />);
    expect(screen.queryByText('Set as wallpaper')).toBeNull();
  });

  it('GROW-VisionBoard-19 the slideshow shows a counter and swipe buttons move it', async () => {
    put(pic(), pic({ title: 'Porto', sort: 1 }));
    await renderScreen(<VisionBoard />);
    await fireEvent.press(screen.getByText('Play slideshow'));
    expect(screen.getByText('1 of 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next picture'));
    expect(screen.getByText('2 of 2')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close slideshow'));
    expect(screen.queryByText('2 of 2')).toBeNull();
  });
});
