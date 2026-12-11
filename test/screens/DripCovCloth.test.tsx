import { Alert, BackHandler, PixelRatio } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import ClothAdd from '@/app/ClothAdd';
import ClothItem from '@/app/ClothItem';
import ClothPhotos from '@/app/ClothPhotos';
import { useClothDraft } from '@/features/wardrobe/draft';
import { useWardrobe, type ClothInput } from '@/features/wardrobe/store';
import type { MediaRef } from '@/lib/media';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { files, queueImages, setFreeSpace } from '../mocks';

const piece = (over: Partial<ClothInput> = {}): ClothInput => ({ name: 'Tee', cat: 'Shirt', color: '#17140f', size: 'M', count: 1, season: 'All year', brand: '', photos: [], ...over });
const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);
const ref = (n: number): MediaRef => ({ id: `p${n}`, path: `media/tmp/d1/p${n}.jpg`, kind: 'photo', mime: 'image/jpeg', bytes: 10, w: 100, h: 100, createdAt: 1 });

/** Every rendered Text must be free to wrap. */
const noClip = () => {
  const texts = screen.queryAllByText(/./);
  expect(texts.length).toBeGreaterThan(0);
  for (const t of texts) {
    expect(t.props.numberOfLines).toBeUndefined();
    expect(t.props.ellipsizeMode).toBeUndefined();
  }
};

/** Android back: run the registered handlers, newest first, until one says handled. */
function captureBack() {
  const handlers: (() => boolean)[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_n: string, fn: () => boolean) => {
    handlers.push(fn);
    return { remove: () => { handlers.splice(handlers.indexOf(fn), 1); } };
  }) as never);
  return () => { for (const h of [...handlers].reverse()) if (h()) return true; return false; };
}

/** A photo from the camera or picker, left in the fake cache like the system does. */
let shots = 0;
function shot(w = 800, h = 600) {
  const f = new File(Paths.cache, `shot-${shots++}.jpg`);
  f.create({ intermediates: true });
  f.write(new Uint8Array(1000));
  return { canceled: false, assets: [{ uri: f.uri, width: w, height: h, fileSize: 1000, fileName: 'IMG.jpg' }] };
}
let resizes: { width?: number; height?: number }[] = [];
function fakeManipulator() {
  resizes = [];
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    let size = { w: 800, h: 600 };
    const ctx = {
      resize(r: { width?: number; height?: number }) { resizes.push(r); size = { w: r.width ?? 1600, h: r.height ?? 1200 }; return ctx; },
      renderAsync: async () => ({
        width: size.w, height: size.h,
        saveAsync: jest.fn(async (o: { format: string }) => {
          const f = new File(Paths.cache, `out-${shots++}.jpg`);
          f.create({ intermediates: true });
          f.write(new Uint8Array(500));
          return { uri: f.uri, width: size.w, height: size.h, format: o.format };
        }),
      }),
    };
    return ctx;
  }) as never);
}

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00');
  registry.resetAll();
  params({});
  useClothDraft.getState().clear();
  (router as unknown as { dismissTo: jest.Mock }).dismissTo = jest.fn();
  (router.push as jest.Mock).mockClear();
  (ImagePicker.launchCameraAsync as jest.Mock).mockClear();
  fakeManipulator();
});
afterEach(() => jest.restoreAllMocks());

const take = async () => {
  await fireEvent.press(screen.getByLabelText('Take photo'));
  await act(async () => {});
};

describe('ClothPhotos', () => {
  it('DRIP-ClothPhotos-02 with nothing ticked Next is disabled and the sub line says Pick a photo', async () => {
    await renderScreen(<ClothPhotos />);
    expect(screen.getByLabelText('Next').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Step 1 of 2. Pick a photo')).toBeTruthy();
  });

  it('DRIP-ClothPhotos-03 a fifth photo cannot be ticked while four are, and 4 is the max shows', async () => {
    queueImages(shot(), shot(), shot(), shot(), shot());
    await renderScreen(<ClothPhotos />);
    for (let i = 0; i < 5; i += 1) await take();
    expect(screen.getByText('Step 1 of 2. 4 selected')).toBeTruthy();
    const unticked = screen.getAllByRole('checkbox').filter((c) => !c.props.accessibilityState.checked);
    expect(unticked).toHaveLength(1);
    await fireEvent.press(unticked[0]);
    expect(screen.getByText('4 is the max')).toBeTruthy();
    expect(screen.getAllByRole('checkbox').filter((c) => c.props.accessibilityState.checked)).toHaveLength(4);
  });

  it('DRIP-ClothPhotos-05 a big photo is stored under the media folder as at most 1600 px', async () => {
    queueImages(shot(4000, 3000));
    await renderScreen(<ClothPhotos />);
    await take();
    expect(resizes).toEqual([{ width: 1600 }]);
    const stored = Object.keys(files()).filter((k) => k.includes('/media/'));
    expect(stored.some((k) => k.includes('/media/tmp/') && k.endsWith('.jpg'))).toBe(true);
    expect(Object.keys(files()).filter((k) => k.includes('/cache/')).length).toBe(0);
  });

  it('DRIP-ClothPhotos-06 a HEIC photo is saved as a JPEG', async () => {
    const heic = shot(800, 600);
    heic.assets[0].fileName = 'IMG_1.HEIC';
    queueImages(heic);
    await renderScreen(<ClothPhotos />);
    await take();
    const stored = Object.keys(files()).filter((k) => k.includes('/media/tmp/') && !k.endsWith('draft.json'));
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatch(/\.jpg$/);
    expect(stored[0]).not.toMatch(/heic/i);
  });

  it('DRIP-ClothPhotos-07 a denied camera shows an alert with Open settings', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true });
    await renderScreen(<ClothPhotos />);
    await take();
    expect(alert).toHaveBeenCalledTimes(1);
    expect((alert.mock.calls[0][2] ?? []).map((b) => b.text)).toContain('Open settings');
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('DRIP-ClothPhotos-08 a camera that cannot ask again shows the alert and never opens the camera', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    (ImagePicker.requestCameraPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false });
    await renderScreen(<ClothPhotos />);
    await take();
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0]).toBe('Camera is off');
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('DRIP-ClothPhotos-09 a full phone says Not enough space and adds no tile', async () => {
    setFreeSpace(1000);
    queueImages(shot());
    await renderScreen(<ClothPhotos />);
    await take();
    expect(screen.getByText('Not enough space. Free some and try again.')).toBeTruthy();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(Object.keys(files()).filter((k) => k.includes('/media/'))).toHaveLength(0);
  });

  it('DRIP-ClothPhotos-10 Cancel after two photos deletes the draft files', async () => {
    queueImages(shot(), shot());
    await renderScreen(<ClothPhotos />);
    await take();
    await take();
    expect(Object.keys(files()).filter((k) => k.includes('/media/tmp/') && k.endsWith('.jpg'))).toHaveLength(2);
    await fireEvent.press(screen.getByText('Cancel'));
    await fireEvent.press(screen.getByText('Discard'));
    await act(async () => {});
    expect(Object.keys(files()).filter((k) => k.includes('/media/'))).toHaveLength(0);
  });

  it('DRIP-ClothPhotos-11 Android back with two photos asks Discard these photos?', async () => {
    const back = captureBack();
    queueImages(shot(), shot());
    await renderScreen(<ClothPhotos />);
    await take();
    await take();
    await act(async () => { back(); });
    expect(screen.getByText('Discard these photos?')).toBeTruthy();
  });

  it('DRIP-ClothPhotos-12 Next with two photos opens ClothAdd holding both as the draft', async () => {
    queueImages(shot(), shot());
    await renderScreen(<ClothPhotos />);
    await take();
    await take();
    await fireEvent.press(screen.getByLabelText('Next'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/ClothAdd' }));
    expect(useClothDraft.getState().photos).toHaveLength(2);
  });

  it('DRIP-ClothPhotos-13 a ticked tile reads its place, for example 1 of 4', async () => {
    queueImages(shot());
    await renderScreen(<ClothPhotos />);
    await take();
    expect(screen.getByLabelText(/^Photo 1, .*, selected, 1 of 4$/)).toBeTruthy();
  });

  it('DRIP-ClothPhotos-14 the note has no Sample and no cuts out', async () => {
    await renderScreen(<ClothPhotos />);
    expect(screen.getByText(/Pick up to 4 photos/)).toBeTruthy();
    expect(screen.queryByText(/Sample/i)).toBeNull();
    expect(screen.queryByText(/cuts out/i)).toBeNull();
  });
});

describe('ClothAdd', () => {
  it('DRIP-ClothAdd-23 Save with no name buzzes once, saves nothing and shows a red line that clears when fixed', async () => {
    await renderScreen(<ClothAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByLabelText('Save'));
    expect(useWardrobe.getState().items).toHaveLength(0);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Give it a name.').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tee');
    expect(screen.queryByText('Give it a name.')).toBeNull();
  });
  it('DRIP-ClothAdd-02 the name is trimmed on save', async () => {
    await renderScreen(<ClothAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), '  Tee  ');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    expect(useWardrobe.getState().items.map((i) => i.name)).toEqual(['Tee']);
  });

  it('DRIP-ClothAdd-04 two draft photos open with an empty name and no guess', async () => {
    useClothDraft.getState().set('d1', [ref(1), ref(2)]);
    await renderScreen(<ClothAdd />);
    expect(screen.getByLabelText('Name').props.value).toBe('');
    expect(screen.getByText('2 photos')).toBeTruthy();
  });

  it('DRIP-ClothAdd-09 minus at 1 stays at 1', async () => {
    await renderScreen(<ClothAdd />);
    await fireEvent.press(screen.getByLabelText('Fewer how many'));
    await fireEvent.press(screen.getByLabelText('Fewer how many'));
    expect(screen.getByLabelText('how many 1')).toBeTruthy();
  });

  it('DRIP-ClothAdd-11 with four photos the add tile is gone', async () => {
    useClothDraft.getState().set('d1', [ref(1), ref(2), ref(3), ref(4)]);
    await renderScreen(<ClothAdd />);
    expect(screen.queryByLabelText('Add photo')).toBeNull();
  });

  it('DRIP-ClothAdd-12 a long press removes one of two photos', async () => {
    useClothDraft.getState().set('d1', [ref(1), ref(2)]);
    await renderScreen(<ClothAdd />);
    await fireEvent(screen.getByLabelText('Photo 1 of 2. Tap to replace, long press to remove'), 'longPress');
    expect(screen.getByText('1 photo')).toBeTruthy();
    expect(screen.getByLabelText('Add photo')).toBeTruthy();
  });

  it('DRIP-ClothAdd-13 Android back on a dirty form asks Discard changes?', async () => {
    const back = captureBack();
    await renderScreen(<ClothAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tee');
    await act(async () => { back(); });
    expect(screen.getByText('Discard changes?')).toBeTruthy();
  });

  it('DRIP-ClothAdd-14 edit mode has no Step 2 of 2 and the back label is Cancel', async () => {
    params({ id: useWardrobe.getState().add(piece()) });
    await renderScreen(<ClothAdd />);
    expect(screen.queryByText('Step 2 of 2')).toBeNull();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('DRIP-ClothAdd-16 a valid new form opens ClothItem and back goes to Wardrobe', async () => {
    await renderScreen(<ClothAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Tee');
    await fireEvent.press(screen.getByLabelText('Save'));
    await act(async () => {});
    const id = useWardrobe.getState().items[0].id;
    const dismiss = (router as unknown as { dismissTo: jest.Mock }).dismissTo;
    expect(dismiss).toHaveBeenCalledWith('/Wardrobe');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/ClothItem', params: { id } });
    expect(dismiss.mock.invocationCallOrder[0]).toBeLessThan((router.push as jest.Mock).mock.invocationCallOrder[0]);
  });

  it('DRIP-ClothAdd-18 with no photo the caption is No photo yet and never Background removed', async () => {
    await renderScreen(<ClothAdd />);
    expect(screen.getByText('No photo yet')).toBeTruthy();
    expect(screen.queryByText(/Background removed/)).toBeNull();
  });

  it('DRIP-ClothAdd-20 at font scale 2 the rows wrap and nothing is clipped', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    await renderScreen(<ClothAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Long '.repeat(12).trim());
    noClip();
  });
});

describe('ClothItem', () => {
  it('DRIP-ClothItem-02 an unknown id opens the gone screen', async () => {
    params({ id: 'nope' });
    await renderScreen(<ClothItem />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });

  it('DRIP-ClothItem-05 one wear reads 1 wear', async () => {
    const id = useWardrobe.getState().add(piece());
    useWardrobe.getState().wore(id, Date.parse('2026-12-01T10:00:00'));
    params({ id });
    await renderScreen(<ClothItem />);
    expect(screen.getByText('1 wear')).toBeTruthy();
  });

  it('DRIP-ClothItem-06 Wore it today adds one wear and disables the button', async () => {
    const id = useWardrobe.getState().add(piece());
    params({ id });
    await renderScreen(<ClothItem />);
    await fireEvent.press(screen.getByText('Wore it today'));
    expect(useWardrobe.getState().wears).toHaveLength(1);
    expect(screen.getByText('1 wear')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Wore it today' })).toBeDisabled();
  });

  it('DRIP-ClothItem-07 a wear already logged today leaves Wore it today disabled', async () => {
    const id = useWardrobe.getState().add(piece());
    useWardrobe.getState().wore(id);
    params({ id });
    await renderScreen(<ClothItem />);
    expect(screen.getByRole('button', { name: 'Wore it today' })).toBeDisabled();
    await fireEvent.press(screen.getByText('Wore it today'));
    expect(useWardrobe.getState().wears).toHaveLength(1);
  });

  it('DRIP-ClothItem-09 Mark clean empties the wash and the row reads No', async () => {
    const id = useWardrobe.getState().add(piece());
    useWardrobe.getState().setWash(id, '2026-12-12');
    params({ id });
    await renderScreen(<ClothItem />);
    expect(screen.getByLabelText(/^In the laundry, Yes/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^In the laundry, Yes/));
    await fireEvent.press(screen.getByText('Mark clean'));
    expect(useWardrobe.getState().items[0].washUntil).toBeNull();
    expect(screen.getByLabelText('In the laundry, No')).toBeTruthy();
  });

  it('DRIP-ClothItem-12 Worn with opens Outfit filtered to the piece', async () => {
    const a = useWardrobe.getState();
    const [x, y] = [a.add(piece({ name: 'Tee' })), a.add(piece({ name: 'Cap', cat: 'Other' }))];
    a.logFit({ at: Date.now(), occasion: 'Home', clothIds: [x, y], photo: null, rating: null, washIds: [] });
    params({ id: x });
    await renderScreen(<ClothItem />);
    await fireEvent.press(screen.getByLabelText('Worn with, Cap'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Outfit', params: { piece: x } });
  });

  it('DRIP-ClothItem-14 Undo within ten seconds brings the piece back with the same id', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee' }));
    params({ id });
    await renderScreen(<><ClothItem /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete'));
    expect(useWardrobe.getState().items[0].deletedAt).not.toBeNull();
    await act(async () => { jest.advanceTimersByTime(9000); });
    await fireEvent.press(screen.getByText('Undo'));
    expect(useWardrobe.getState().items).toHaveLength(1);
    expect(useWardrobe.getState().items[0]).toMatchObject({ id, deletedAt: null });
  });

  it('DRIP-ClothItem-18 three photos show the dots and the first photo is labelled', async () => {
    const id = useWardrobe.getState().add(piece({ name: 'Tee', photos: [ref(1), ref(2), ref(3)] }));
    params({ id });
    await renderScreen(<ClothItem />);
    expect(screen.getByLabelText('Photo 1 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Tee, photo 1 of 3')).toBeTruthy();
    expect(screen.queryByLabelText('Photo 1 of 1')).toBeNull();
  });

  it('DRIP-ClothItem-20 a 100 character name at font scale 2 wraps', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const name = 'Longname '.repeat(11).trim().slice(0, 100);
    params({ id: useWardrobe.getState().add(piece({ name })) });
    await renderScreen(<ClothItem />);
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    noClip();
  });
});
