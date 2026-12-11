import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as ImagePicker from 'expo-image-picker';
import * as Manipulator from 'expo-image-manipulator';
import * as router from 'expo-router';
import { Linking, Modal, Platform } from 'react-native';
import VisionBoard from '@/app/VisionBoard';
import { empty, useManifest, type Picture } from '@/features/manifest/store';
import { create } from '@/lib/record';
import { ToastHost } from '@/ui';
import { advance, useTestClock } from '../clock';
import { cacheFile } from '../growAudio';
import { queueImages } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
const mockMotion = { reduce: false };
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => mockMotion.reduce, default: require('../reanimated-stub').default }));

const pic = (p: Partial<Picture> = {}): Picture =>
  create<Picture>({ title: 'Lisbon', area: 'Travel', media: null, legacyUri: null, missing: false, art: 'shoe', bg: '#fbe0e6', width: 300, height: 400, manifestationIds: [], sort: 0, ...p } as never);
const put = (...pictures: Picture[]) => useManifest.setState({ ...empty(), pictures });

beforeEach(() => {
  useTestClock('2026-12-10T12:00');
  useManifest.setState(empty());
  mockMotion.reduce = false;
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({});
  (activateKeepAwakeAsync as jest.Mock).mockClear();
  (deactivateKeepAwake as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe('VisionBoard adding pictures (coverage)', () => {
  it('GROW-VisionBoard-06 five picked and two that fail: a toast says 2 of 5 and three pictures are added', async () => {
    let n = 0;
    jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation(((uri: string) => {
      const ctx = {
        resize: () => ctx,
        renderAsync: async () => {
          if (uri.includes('bad')) throw new Error('decode failed');
          return { width: 800, height: 600, saveAsync: async () => ({ uri: cacheFile(`Out/o-${n++}.jpg`, 50), width: 800, height: 600 }) };
        },
      };
      return ctx;
    }) as never);
    const asset = (name: string) => ({ uri: cacheFile(`ImagePicker/${name}`, 200), width: 800, height: 600, fileName: name, mimeType: 'image/jpeg' });
    queueImages({ canceled: false, assets: [asset('a.jpg'), asset('bad1.jpg'), asset('b.jpg'), asset('bad2.jpg'), asset('c.jpg')] });
    await renderScreen(<><VisionBoard /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Add pictures'));
    expect(await screen.findByText('2 of 5 could not be added')).toBeTruthy();
    expect(screen.getByText('3 new pictures')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add'));
    await waitFor(() => expect(useManifest.getState().pictures).toHaveLength(3));
    expect(screen.getAllByLabelText(/, picture \d of 3$/)).toHaveLength(3);
  });

  it('GROW-VisionBoard-07 when photos are refused the screen says Photos are off and Open Settings opens Settings', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockRejectedValueOnce(new Error('Missing photo library permission'));
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await renderScreen(<VisionBoard />);
    await fireEvent.press(screen.getByLabelText('Add pictures'));
    expect(await screen.findByText('Photos are off')).toBeTruthy();
    await fireEvent.press(screen.getByText('Open Settings'));
    expect(open).toHaveBeenCalled();
    expect(useManifest.getState().pictures).toHaveLength(0);
  });
});

describe('VisionBoard tiles (coverage)', () => {
  it('GROW-VisionBoard-11 on the web Remove asks first and nothing is removed until confirmed', async () => {
    const was = Platform.OS;
    (Platform as { OS: string }).OS = 'web';
    try {
      put(pic());
      await renderScreen(<VisionBoard />);
      await fireEvent.press(screen.getByLabelText('Lisbon, Travel, picture 1 of 1'));
      await fireEvent.press(screen.getByText('Remove'));
      expect(screen.getByText('Remove this picture?')).toBeTruthy();
      expect(useManifest.getState().pictures[0].deletedAt).toBeNull();
      await fireEvent.press(screen.getByText('Keep'));
      expect(useManifest.getState().pictures[0].deletedAt).toBeNull();
    } finally {
      (Platform as { OS: string }).OS = was;
    }
  });

  it('GROW-VisionBoard-22 a tile reads title, area and place in the list, and offers Edit and Remove actions', async () => {
    put(...Array.from({ length: 12 }, (_, i) => pic({ title: i === 2 ? 'Lisbon' : `Dream ${i}`, sort: i })));
    await renderScreen(<VisionBoard />);
    const tile = screen.getByRole('button', { name: 'Lisbon, Travel, picture 3 of 12' });
    expect(tile.props.accessibilityHint).toBe('Opens details');
    expect(tile.props.accessibilityActions.map((a: { name: string }) => a.name)).toEqual(['activate', 'remove']);
    await act(async () => { tile.props.onAccessibilityAction({ nativeEvent: { actionName: 'remove' } }); });
    expect(screen.getByText('Remove this picture?')).toBeTruthy();
  });
});

describe('VisionBoard slideshow (coverage)', () => {
  const modalAnimation = () => {
    type N = { type: unknown; props: { animationType?: string }; parent: N | null };
    let n = screen.getByLabelText('Close slideshow') as unknown as N | null;
    while (n && n.props.animationType === undefined) n = n.parent;
    return n?.props.animationType;
  };
  const three = () => put(pic({ title: 'One', sort: 0 }), pic({ title: 'Two', sort: 1 }), pic({ title: 'Three', sort: 2 }));

  it('GROW-VisionBoard-18 holding the picture pauses the slideshow and letting go resumes it', async () => {
    three();
    await renderScreen(<VisionBoard />);
    await fireEvent.press(screen.getByText('Play slideshow'));
    expect(screen.getByText('1 of 3')).toBeTruthy();
    await act(async () => { advance(4100); });
    expect(screen.getByText('2 of 3')).toBeTruthy();
    const hold = screen.getByLabelText(/Hold to pause/);
    await fireEvent(hold, 'pressIn');
    await act(async () => { advance(8100); });
    expect(screen.getByText('2 of 3')).toBeTruthy();
    await fireEvent(hold, 'pressOut');
    await act(async () => { advance(4100); });
    expect(screen.getByText('3 of 3')).toBeTruthy();
  });

  it('GROW-VisionBoard-20 with reduce motion on the slideshow opens with no fade', async () => {
    mockMotion.reduce = true;
    three();
    await renderScreen(<VisionBoard />);
    await fireEvent.press(screen.getByText('Play slideshow'));
    expect(modalAnimation()).toBe('none');
    await fireEvent.press(screen.getByLabelText('Close slideshow'));
    mockMotion.reduce = false;
    await fireEvent.press(screen.getByText('Play slideshow'));
    expect(modalAnimation()).toBe('fade');
  });

  it('GROW-VisionBoard-21 the screen is kept awake while the slideshow is open and released when it closes', async () => {
    three();
    await renderScreen(<VisionBoard />);
    expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Play slideshow'));
    expect(activateKeepAwakeAsync).toHaveBeenCalledWith('vision-slideshow');
    expect(deactivateKeepAwake).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Close slideshow'));
    expect(deactivateKeepAwake).toHaveBeenCalledWith('vision-slideshow');
  });
});
