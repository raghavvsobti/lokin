import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as router from 'expo-router';
import PersonAdd from '@/app/PersonAdd';
import { Face } from '@/features/squad/parts';
import { useSquad } from '@/features/squad/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { queueImages } from '../mocks';
import { act, fireEvent, renderScreen, screen } from '../render';

// CROP-11 and CROP-12 build a `Face` straight from a hand-written photo ref with no file behind it
// on the test filesystem. They are about the crop math, not about `mediaExists` gating (that is
// FaceMedia.test.tsx's job), so the file is treated as present here.
jest.mock('@/lib/media', () => ({ ...jest.requireActual('@/lib/media'), mediaExists: jest.fn(async () => true) }));

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const flat = (s: unknown): Record<string, number> => Object.assign({}, ...[s].flat(3).filter(Boolean));
const touch = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y, touches: [{ pageX: x, pageY: y }] } });
const pinch = (d: number) => ({ nativeEvent: { pageX: 100, pageY: 100, touches: [{ pageX: 100 - d / 2, pageY: 100 }, { pageX: 100 + d / 2, pageY: 100 }] } });

function cacheFile(name: string): string {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true });
  f.write(new Uint8Array(100));
  return f.uri;
}
/** The image manipulator hands back a picture of this shape, as if the system crop was skipped or done. */
function shapeOf(w: number, h: number) {
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = { resize: () => ctx, renderAsync: async () => ({ width: w, height: h, saveAsync: async () => ({ uri: cacheFile(`M/${Math.random()}.jpg`), width: w, height: h }) }) };
    return ctx;
  }) as unknown as typeof Manipulator.ImageManipulator.manipulate);
}
const pickedAsset = (w: number, h: number) => ({ canceled: false, assets: [{ uri: cacheFile(`ImagePicker/${Math.random()}.jpg`), width: w, height: h, type: 'image', fileName: 'a.jpg', mimeType: 'image/jpeg' }] });

beforeEach(() => { registry.resetAll(); useTestClock('2026-12-10T12:00:00Z'); params({}); });
afterEach(() => jest.restoreAllMocks());

describe('CROP person photo', () => {
  it('CROP-09 Add photo asks the system picker for a 1:1 crop of one photo', async () => {
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByLabelText('Add photo'));
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1], allowsMultipleSelection: false, quality: 1 }));
  });

  it('CROP-10 Take a photo opens the camera with the same 1:1 crop', async () => {
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByText('Take a photo'));
    expect(ImagePicker.launchCameraAsync).toHaveBeenLastCalledWith(expect.objectContaining({ allowsEditing: true, aspect: [1, 1] }));
  });

  it('CROP-11 a face with no focus is the plain cover crop it always was', async () => {
    await renderScreen(<Face p={{ name: 'Asha', photo: { id: 'p', path: 'media/squad/p.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 1, w: 2000, h: 1000, createdAt: 1 } }} size={48} />);
    await act(async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); });
    const img = screen.getByTestId('face-photo', { includeHiddenElements: true });
    expect(flat(img.props.style)).toMatchObject({ top: 0, left: 0, width: 48, height: 48 });
    expect(img.props.contentFit).toBe('cover');
  });

  it('CROP-12 a face with a focus shows the picture sized and moved so that point is in the middle', async () => {
    const photo = { id: 'p', path: 'media/squad/p.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 1, w: 2000, h: 1000, createdAt: 1 };
    await renderScreen(<Face p={{ name: 'Asha', photo, photoFocus: { x: 0.7, y: 0.5, zoom: 1 } }} size={100} />);
    await act(async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); });
    const s = flat(screen.getByTestId('face-photo', { includeHiddenElements: true }).props.style);
    expect(s).toMatchObject({ width: 200, height: 100 });
    expect(s.left + 0.7 * s.width).toBeCloseTo(50);
    expect(s.top + 0.5 * s.height).toBeCloseTo(50);
  });

  it('CROP-13 a wide photo opens Adjust photo, dragging and Use this save the framing on the person', async () => {
    shapeOf(2000, 1000);
    queueImages(pickedAsset(2000, 1000));
    await renderScreen(<><PersonAdd /><ToastHost /></>);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Asha');
    await fireEvent.press(screen.getByLabelText('Add photo'));
    await act(async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); });
    expect(screen.getByTestId('adjust-frame')).toBeTruthy();
    const frame = screen.getByTestId('adjust-frame');
    await fireEvent(frame, 'responderGrant', touch(100, 100));
    await fireEvent(frame, 'responderMove', touch(100 - 48, 100));
    await fireEvent(frame, 'responderRelease', touch(52, 100));
    await fireEvent.press(screen.getByText('Use this'));
    await fireEvent.press(screen.getByText('Add person'));
    const p = useSquad.getState().people.find((x) => x.name === 'Asha')!;
    expect(p.photo?.w).toBe(2000);
    // The picture is 480 wide in the 240 frame, so a 48 px drag left moves the focus 0.1 right.
    expect(p.photoFocus!.x).toBeCloseTo(0.6);
    expect(p.photoFocus!.y).toBeCloseTo(0.5);
    expect(p.photoFocus!.zoom).toBe(1);
  });

  it('CROP-14 a photo the system already cropped square does not open Adjust photo', async () => {
    shapeOf(800, 800);
    queueImages(pickedAsset(800, 800));
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByLabelText('Add photo'));
    await act(async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); });
    expect(screen.queryByTestId('adjust-frame')).toBeNull();
    expect(screen.getByLabelText('Change photo')).toBeTruthy();
  });

  it('CROP-15 the zoom buttons and a two finger pinch zoom, and never past the limits', async () => {
    shapeOf(1000, 1000);
    queueImages(pickedAsset(1000, 1000));
    await renderScreen(<PersonAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Asha');
    await fireEvent.press(screen.getByLabelText('Add photo'));
    await act(async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); });
    await fireEvent.press(screen.getByText('Adjust photo'));
    expect(screen.getByLabelText('Zoom out').props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByLabelText('Zoom in'));
    await fireEvent.press(screen.getByLabelText('Zoom in'));
    const frame = screen.getByTestId('adjust-frame');
    await fireEvent(frame, 'responderGrant', pinch(100));
    await fireEvent(frame, 'responderMove', pinch(100));
    await fireEvent(frame, 'responderMove', pinch(200));
    await fireEvent(frame, 'responderRelease', pinch(200));
    await fireEvent.press(screen.getByText('Use this'));
    await fireEvent.press(screen.getByText('Add person'));
    const p = useSquad.getState().people.find((x) => x.name === 'Asha')!;
    expect(p.photoFocus!.zoom).toBeCloseTo(3);
  });

  it('CROP-16 Adjust photo on an existing person opens at their saved framing and saves a new one', async () => {
    shapeOf(2000, 1000);
    const photo = { id: 'p', path: 'media/squad/p.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 1, w: 2000, h: 1000, createdAt: 1 };
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', photo, photoFocus: { x: 0.6, y: 0.5, zoom: 2 } } as never);
    params({ id });
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByText('Adjust photo'));
    const s = flat(screen.getByTestId('adjust-image').props.style);
    expect(s.width).toBeCloseTo(960);
    await fireEvent.press(screen.getByLabelText('Zoom in'));
    await fireEvent.press(screen.getByText('Use this'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useSquad.getState().people.find((x) => x.id === id)!.photoFocus).toMatchObject({ x: 0.6, zoom: 2.25 });
  });

  it('CROP-17 people saved before this change have no focus and keep their photo as it was', async () => {
    const photo = { id: 'p', path: 'media/squad/p.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 1, w: 2000, h: 1000, createdAt: 1 };
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', photo } as never);
    params({ id });
    await renderScreen(<PersonAdd />);
    await fireEvent.press(screen.getByText('Save'));
    const p = useSquad.getState().people.find((x) => x.id === id)!;
    expect(p.photo).toEqual(photo);
    expect(p.photoFocus).toBeUndefined();
  });
});
