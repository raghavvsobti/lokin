import '@/features';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { router, useLocalSearchParams } from 'expo-router';
import { AccessibilityInfo } from 'react-native';

import Salon from '@/app/Salon';
import SalonAdd from '@/app/SalonAdd';
import SalonVisit from '@/app/SalonVisit';
import { blankVisit, useSalon, type VisitDraft } from '@/features/salon/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { files, pickerCalls, queueImages, setLocale, wallDate, asAndroid } from '../mocks';

// The date dialogs here are the Android ones. Jest runs as iOS.
beforeEach(asAndroid);

const params = useLocalSearchParams as jest.Mock;

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true), getStringAsync: jest.fn(async () => '') }));

let made = 0;
/** A picker result whose file sits in the fake cache, like the system leaves it. */
function shot(w = 800, h = 600) {
  const f = new File(Paths.cache, `shot-${made++}.jpg`);
  f.create({ intermediates: true });
  f.write(new Uint8Array(1000));
  return { canceled: false, assets: [{ uri: f.uri, width: w, height: h, fileSize: 1000, fileName: 'IMG.jpg' }] };
}
/** The image manipulator writes its JPEG into the fake cache and returns that URI. */
function fakeManipulator() {
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({
        width: 800, height: 600,
        saveAsync: async () => {
          const f = new File(Paths.cache, `out-${made++}.jpg`);
          f.create({ intermediates: true });
          f.write(new Uint8Array(500));
          return { uri: f.uri, width: 800, height: 600 };
        },
      }),
    };
    return ctx;
  }) as never);
}

afterEach(() => jest.restoreAllMocks());

beforeEach(() => {
  jest.clearAllMocks();
  fakeManipulator();
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
  params.mockReturnValue({});
});

const visit = (date: string, over: Partial<VisitDraft> = {}) => useSalon.getState().save({ ...blankVisit(date), services: ['Fade'], ...over });
const stored = () => Object.keys(files()).filter((k) => k.includes('/media/') && !k.endsWith('draft.json'));
const liveVisits = () => useSalon.getState().visits.filter((v) => v.deletedAt === null);

describe('Salon list', () => {
  it('GLOW-Salon-06 500 visits open on a window of rows, not all 500', async () => {
    const many = Array.from({ length: 500 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 11, 9) - i * 86_400_000);
      return { ...blankVisit(d.toISOString().slice(0, 10)), services: ['Fade'], place: `Place ${i}`, id: `v${i}`, createdAt: 1, updatedAt: 1, deletedAt: null };
    });
    useSalon.setState({ visits: many });
    expect(liveVisits()).toHaveLength(500);
    const warm = await renderScreen(<Salon />); // warm up the module graph, then time the real paint
    await warm.unmount();
    const t0 = performance.now();
    await renderScreen(<Salon />);
    const ms = performance.now() - t0;
    const mounted = screen.getAllByLabelText(/Fade/).length;
    expect(mounted).toBeGreaterThan(5);
    expect(mounted).toBeLessThan(60);
    expect(ms).toBeLessThan(200);
  });

  it('GLOW-Salon-09 with notifications denied, Remind me says they are off and offers Open settings', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false });
    visit('2026-12-01');
    await renderScreen(<Salon />);
    await fireEvent.press(screen.getByText('Remind me'));
    expect(await screen.findByText(/^Notifications are off/)).toBeTruthy();
    expect(screen.getByText('Open settings')).toBeTruthy();
  });

  it('GLOW-Salon-12 a row reads its date, services, who and price to a screen reader', async () => {
    visit('2026-12-01', { services: ['Fade', 'Beard trim'], barber: 'Imran', place: 'Kut Kings', price: { minor: 65000, currency: 'INR' } });
    await renderScreen(<Salon />);
    const row = screen.getByLabelText(/December/);
    const label = row.props.accessibilityLabel as string;
    expect(label).toMatch(/1/);
    expect(label).toContain('Fade, beard trim');
    expect(label).toContain('Imran, Kut Kings');
    expect(label).toContain('₹650');
    await fireEvent.press(row);
    expect((router.push as jest.Mock).mock.calls.at(-1)[0]).toMatchObject({ pathname: '/SalonVisit' });
  });
});

describe('SalonVisit', () => {
  const open = (id: string) => { params.mockReturnValue({ id }); return renderScreen(<><SalonVisit /><ToastHost /></>); };

  it('GLOW-SalonVisit-02 with no photo the Before and After tiles read "Add photo" with no cartoon', async () => {
    const v = visit('2026-12-01');
    await open(v.id);
    expect(screen.getAllByText('Add photo')).toHaveLength(2);
    expect(screen.queryByText(/Looping|Long hair|Fade look/i)).toBeNull();
    expect(screen.queryByLabelText('Reference photo')).toBeNull();
  });

  it('GLOW-SalonVisit-03 a photo from the picker cache is stored under the document folder', async () => {
    const v = visit('2026-12-01');
    queueImages(shot());
    await open(v.id);
    await fireEvent.press(screen.getByLabelText('Before photo, add'));
    await act(async () => {});
    const ref = useSalon.getState().visits[0].photos.before!;
    expect(ref.path).toMatch(/^media\/salon\/.+\.jpg$/);
    const keys = stored();
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^file:\/\/\/?data\/user\/0\/lokin\/files\/media\/salon\//);
    expect(Object.keys(files()).some((k) => k.includes('/cache/'))).toBe(false);
  });

  it('GLOW-SalonVisit-04 when the picker throws the screen says "Could not add the photo."', async () => {
    const v = visit('2026-12-01');
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockRejectedValueOnce(new Error('picker crashed'));
    await open(v.id);
    await fireEvent.press(screen.getByLabelText('After photo, add'));
    expect(await screen.findByText('Could not add the photo.')).toBeTruthy();
    expect(useSalon.getState().visits[0].photos.after).toBeNull();
  });

  it('GLOW-SalonVisit-05 Remove clears the photo and deletes its file', async () => {
    const v = visit('2026-12-01');
    queueImages(shot());
    await open(v.id);
    await fireEvent.press(screen.getByLabelText('Before photo, add'));
    await act(async () => {});
    expect(stored()).toHaveLength(1);
    expect(screen.getByLabelText('Before photo. Replace')).toBeTruthy();
    await fireEvent.press(screen.getByText('Remove before photo'));
    await act(async () => {});
    expect(useSalon.getState().visits[0].photos.before).toBeNull();
    expect(stored()).toHaveLength(0);
  });

  it('GLOW-SalonVisit-06 a tipped visit with no rating and no products reads "With tip", "Not rated", "None"', async () => {
    const v = visit('2026-12-01', { tipped: true, price: { minor: 65000, currency: 'INR' } });
    await open(v.id);
    expect(screen.getByText('With tip')).toBeTruthy();
    expect(screen.getByText('Not rated')).toBeTruthy();
    expect(screen.getByText('None')).toBeTruthy();
  });

  it('GLOW-SalonVisit-08 Copy announces "Copied" to a screen reader', async () => {
    const v = visit('2026-12-01', { exactText: 'Low fade, No. 2' });
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    await open(v.id);
    await fireEvent.press(screen.getByText('Copy for next visit'));
    await act(async () => {});
    expect(Clipboard.setStringAsync).toHaveBeenCalled();
    expect(say).toHaveBeenCalledWith('Copied');
    expect(screen.getByText('Copied')).toBeTruthy();
  });

  it('GLOW-SalonVisit-09 a confirmed delete goes back with an Undo toast, and Undo brings the visit back', async () => {
    const v = visit('2026-12-01');
    await open(v.id);
    await fireEvent.press(screen.getByText('Delete visit'));
    await fireEvent.press((await screen.findAllByText('Delete')).at(-1)!);
    expect(liveVisits()).toHaveLength(0);
    expect(router.back).toHaveBeenCalled();
    expect(await screen.findByText('Deleted a visit')).toBeTruthy();
    await act(async () => { await fireEvent.press(screen.getByLabelText('Undo')); });
    expect(liveVisits()).toHaveLength(1);
  });

  it('GLOW-SalonVisit-11 the Reference tile shows only when the visit has a reference photo', async () => {
    const v = visit('2026-12-01');
    const view = await open(v.id);
    expect(screen.queryByLabelText('Reference photo')).toBeNull();
    useSalon.getState().setPhoto(v.id, 'ref', { id: 'r1', path: 'media/salon/r1.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 1, createdAt: 1 });
    await view.rerender(<><SalonVisit /><ToastHost /></>);
    expect(screen.getByLabelText('Reference photo')).toBeTruthy();
    expect(screen.getByText('Reference')).toBeTruthy();
  });

  it('GLOW-SalonVisit-12 the empty Before tile reads "Before photo, add"', async () => {
    const v = visit('2026-12-01');
    await open(v.id);
    expect(screen.getByLabelText('Before photo, add')).toBeTruthy();
    expect(screen.getByLabelText('After photo, add')).toBeTruthy();
  });
});

describe('SalonAdd', () => {
  const edit = (id?: string) => { params.mockReturnValue(id ? { id } : {}); return renderScreen(<><SalonAdd /><ToastHost /></>); };

  it('GLOW-SalonAdd-01 the date picker of a new visit blocks future dates', async () => {
    await edit();
    await fireEvent.press(screen.getByLabelText(/^Date, /));
    const call = pickerCalls()[0] as { mode: string; maximumDate: Date };
    expect(call.mode).toBe('date');
    expect(call.maximumDate).toEqual(wallDate(2026, 12, 10));
  });

  it('GLOW-SalonAdd-02 editing a visit dated 3 Nov shows 3 Nov in the date row', async () => {
    const v = visit('2026-11-03');
    await edit(v.id);
    expect(screen.getByLabelText('Date, Nov 3')).toBeTruthy();
    expect(screen.getByText('Edit visit')).toBeTruthy();
  });

  it('GLOW-SalonAdd-02 in en-GB the same date reads 3 Nov', async () => {
    setLocale({ languageTag: 'en-GB', regionCode: 'GB' });
    const v = visit('2026-11-03');
    await edit(v.id);
    expect(screen.getByLabelText('Date, 3 Nov')).toBeTruthy();
  });

  it('GLOW-SalonAdd-05 the price field is empty and hints the newest visit\'s price of 650', async () => {
    visit('2026-11-01', { price: { minor: 70000, currency: 'INR' } });
    visit('2026-12-01', { price: { minor: 65000, currency: 'INR' } });
    await edit();
    const field = screen.getByLabelText('Paid');
    expect(field.props.value).toBe('');
    expect(field.props.placeholder).toBe('650');
  });

  it('GLOW-SalonAdd-07 switching Tipped on and saving stores tipped and the visit reads "With tip"', async () => {
    const view = await edit();
    const sw = screen.getByRole('switch', { name: 'Tipped' });
    expect(sw.props.accessibilityState.checked).toBe(false);
    await fireEvent.press(sw);
    await fireEvent.press(screen.getByText('Fade'));
    await fireEvent.press(screen.getByText('Save'));
    const saved = liveVisits()[0];
    expect(saved.tipped).toBe(true);
    await view.unmount();
    params.mockReturnValue({ id: saved.id });
    await renderScreen(<SalonVisit />);
    expect(screen.getByText('With tip')).toBeTruthy();
  });

  it('GLOW-SalonAdd-08 the weeks stepper stops at 1 and at 26', async () => {
    await edit();
    expect(screen.getByText('4 weeks')).toBeTruthy();
    for (let i = 0; i < 6; i++) await fireEvent.press(screen.getByLabelText('Fewer weeks'));
    expect(screen.getByText('1 week')).toBeTruthy();
    for (let i = 0; i < 30; i++) await fireEvent.press(screen.getByLabelText('More weeks'));
    expect(screen.getByText('26 weeks')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('More weeks'));
    expect(screen.getByText('26 weeks')).toBeTruthy();
  });

  it('GLOW-SalonAdd-09 tapping the chosen rating again clears it and the visit reads "Not rated"', async () => {
    const view = await edit();
    await fireEvent.press(screen.getByLabelText('Rating, Fire'));
    expect(screen.getByLabelText('Rating, Fire').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByLabelText('Rating, Fire'));
    expect(screen.getByLabelText('Rating, Fire').props.accessibilityState.selected).toBe(false);
    await fireEvent.press(screen.getByText('Fade'));
    await fireEvent.press(screen.getByText('Save'));
    const saved = liveVisits()[0];
    expect(saved.rating).toBeNull();
    await view.unmount();
    params.mockReturnValue({ id: saved.id });
    await renderScreen(<SalonVisit />);
    expect(screen.getByText('Not rated')).toBeTruthy();
  });

  it('GLOW-SalonAdd-10 adding a photo and then discarding the form leaves no file behind', async () => {
    queueImages(shot());
    await edit();
    await fireEvent.press(screen.getByLabelText('Add photo, Before'));
    await act(async () => {});
    expect(stored()).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    await fireEvent.press(await screen.findByText('Discard'));
    await act(async () => {});
    expect(stored()).toHaveLength(0);
    expect(liveVisits()).toHaveLength(0);
  });

  it('GLOW-SalonAdd-12 back on an edited form asks "Discard this visit?"', async () => {
    await edit();
    await fireEvent.press(screen.getByText('Fade'));
    await fireEvent.press(screen.getByLabelText('Back to Cancel'));
    expect(await screen.findByText('Discard this visit?')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(liveVisits()).toHaveLength(0);
  });

  it('GLOW-SalonAdd-13 the Tipped control reads as a switch, off', async () => {
    await edit();
    const sw = screen.getByRole('switch', { name: 'Tipped' });
    expect(sw.props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByText('Off')).toBeTruthy();
  });
});
