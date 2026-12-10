import '@/features';
import { File, Paths } from 'expo-file-system';
import * as Manipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { AccessibilityInfo, Linking, PixelRatio } from 'react-native';

import MedAdd from '@/app/MedAdd';
import Medicine from '@/app/Medicine';
import Sick from '@/app/Sick';
import { useGlow } from '@/features/glow/store';
import { blankMed, migrate2, useMedicine } from '@/features/medicine/store';
import { registry } from '@/lib/registry';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { files, queueImages, setLocale } from '../mocks';

const params = (jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock }).useLocalSearchParams;

let made = 0;
function shot() {
  const f = new File(Paths.cache, `med-shot-${made++}.jpg`);
  f.create({ intermediates: true });
  f.write(new Uint8Array(1000));
  return { canceled: false, assets: [{ uri: f.uri, width: 800, height: 600, fileSize: 1000, fileName: 'IMG.jpg' }] };
}
function fakeManipulator() {
  jest.spyOn(Manipulator.ImageManipulator, 'manipulate').mockImplementation((() => {
    const ctx = {
      resize: () => ctx,
      renderAsync: async () => ({
        width: 800, height: 600,
        saveAsync: async () => {
          const f = new File(Paths.cache, `med-out-${made++}.jpg`);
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
  setLocale({ languageTag: 'en-US', regionCode: 'US', firstWeekday: 1 });
  params.mockReturnValue({});
  jest.spyOn(Linking, 'openURL').mockImplementation(async () => undefined as never);
});

const addMed = (p: Partial<ReturnType<typeof blankMed>>) => useMedicine.getState().save({ ...blankMed(), ...p });

/** Every string a rendered tree shows or announces. */
function allText(node: unknown, out: string[] = []): string[] {
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => allText(n, out));
  else if (node && typeof node === 'object') {
    const n = node as { props?: Record<string, unknown>; children?: unknown };
    for (const k of ['accessibilityLabel', 'accessibilityHint', 'placeholder']) if (typeof n.props?.[k] === 'string') out.push(n.props[k] as string);
    allText(n.children, out);
  }
  return out;
}

describe('Medicine list', () => {
  it('GLOW-Medicine-11 no HS-8 banned word on Medicine, MedAdd or Sick', async () => {
    const banned = /\b(safe|recommend|you should take|you have|probably|likely|dose for you)\b|diagnos(?!e\.)/i;
    addMed({ name: 'Paracetamol', purpose: 'Fever', dose: '1 tablet', gapText: '6 h', gapHours: 6, stock: 4, symptoms: ['Fever'], remindTimes: [480] });
    const seen: string[] = [];
    const med = await renderScreen(<Medicine />);
    allText(med.toJSON(), seen);
    await med.unmount();
    const add = await renderScreen(<MedAdd />);
    allText(add.toJSON(), seen);
    await add.unmount();
    const sick = await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    allText(sick.toJSON(), seen);
    await fireEvent.press(screen.getByLabelText('Yes, I have one of these'));
    allText(sick.toJSON(), seen);
    expect(seen.length).toBeGreaterThan(40);
    const hits = seen.filter((s) => banned.test(s.replace('It does not diagnose.', '')));
    expect(hits).toEqual([]);
  });

  it('GLOW-Medicine-13 200 medicines render a window of rows, first paint under 200 ms', async () => {
    const at = Date.now();
    useMedicine.setState({
      meds: Array.from({ length: 200 }, (_, i) => ({ ...blankMed(), id: `m${i}`, createdAt: at, updatedAt: at, deletedAt: null, name: `Med ${i}`, remindTimes: [480] })),
      doses: [],
    });
    // Warm the module graph so only the render is timed.
    await (await renderScreen(<Medicine />)).unmount();
    const t0 = performance.now();
    const view = await renderScreen(<Medicine />);
    const ms = performance.now() - t0;
    const rows = screen.queryAllByText(/^Med \d+$/);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(60);
    expect(ms).toBeLessThan(200);
    await view.unmount();
  });
});

describe('MedAdd', () => {
  it('GLOW-MedAdd-16 a picked label photo is stored under the document folder', async () => {
    queueImages(shot());
    await renderScreen(<MedAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name on the label'), 'Paracetamol');
    await fireEvent.press(screen.getByText('Add'));
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Save'));
    await act(async () => {});
    const stored = useMedicine.getState().meds[0].labelPhoto!;
    expect(stored).toBeTruthy();
    const all = Object.keys(files());
    const docs = all.filter((u) => /^file:\/\/\/?data\/user\/.*\/files\/media\//.test(u));
    expect(docs).toHaveLength(1);
    expect(docs[0].endsWith(`${stored.id}.jpg`)).toBe(true);
    expect(stored.path).toMatch(/^media\/medicine\//);
    expect(all.filter((u) => /\/cache\//.test(u))).toEqual([]);
  });

  it('GLOW-MedAdd-19 a 60 character name wraps at font scale 2, nothing clipped', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const name = 'Extra strength paracetamol and caffeine film coated tablets xy'.slice(0, 60);
    expect(name).toHaveLength(60);
    addMed({ name });
    params.mockReturnValue({ id: useMedicine.getState().meds[0].id });
    await renderScreen(<MedAdd />);
    const field = screen.getByLabelText('Name on the label');
    expect(field.props.value).toBe(name);
    expect(field.props.multiline).toBe(true);
    expect(field.props.ellipsizeMode).toBeUndefined();
    expect(screen.queryAllByText(/./).every((n) => n.props.numberOfLines == null && n.props.ellipsizeMode == null)).toBe(true);
  });

  it('GLOW-MedAdd-20 a v1 store migrates remind, taken and left', () => {
    const t1 = Date.UTC(2026, 10, 1, 9), t2 = Date.UTC(2026, 10, 2, 9);
    const old = { meds: [{ id: 'old1', name: 'Zinc', purpose: 'Colds', dose: '1', remind: '9:30 pm', taken: [t1, t2], left: 8, unit: 'tablets', expiry: '', food: 'Either', gap: '', maxDay: '', prescribed: false, when: '' }] };
    const out = migrate2(old as never, { now: 5_000, dropSeed: (rows: unknown[]) => rows } as never) as unknown as { meds: ReturnType<typeof blankMed>[]; doses: { medId: string; at: number }[] };
    expect(out.meds).toHaveLength(1);
    expect(out.meds[0]).toMatchObject({ id: 'old1', name: 'Zinc', remindTimes: [1290], stock: 8 });
    expect(out.doses.map((d) => d.at)).toEqual([t1, t2]);
    expect(out.doses.every((d) => d.medId === 'old1')).toBe(true);
  });

  it('GLOW-MedAdd-21 an expiry picked as Feb 2028 saves 2028-02-29 with month precision', async () => {
    await renderScreen(<MedAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name on the label'), 'Cough syrup');
    await fireEvent.press(screen.getByLabelText(/^Expires/));
    for (let i = 0; i < 2; i++) await fireEvent.press(await screen.findByLabelText('Next year'));
    await fireEvent.press(screen.getByLabelText('Feb'));
    await fireEvent.press(screen.getByText('Save'));
    expect(useMedicine.getState().meds[0]).toMatchObject({ expiry: '2028-02-29', expiryPrecision: 'month' });
  });
});

describe('Sick', () => {
  it('GLOW-Sick-08 Show my card opens Emergency', async () => {
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('Yes, I have one of these'));
    await fireEvent.press(screen.getByText('Show my card'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Emergency', params: undefined });
  });

  it('GLOW-Sick-28 starting another log asks to end the open one first', async () => {
    useGlow.getState().startIllness('Fever');
    await renderScreen(<Sick />);
    await fireEvent.press(screen.getByLabelText('No, none of these'));
    await fireEvent.press(screen.getByText('Start another sick log'));
    expect(await screen.findByText('End your current sick log first?')).toBeTruthy();
    expect(useGlow.getState().illnesses.filter((i) => i.deletedAt === null && i.endedAt === null)).toHaveLength(1);
    await fireEvent.press(screen.getByText('End it'));
    const open = useGlow.getState().illnesses.filter((i) => i.deletedAt === null && i.endedAt === null);
    expect(open).toHaveLength(0);
  });

  it('GLOW-Sick-30 the red panel is an assertive live region and focus goes to its first button', async () => {
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    jest.spyOn(require('react-native'), 'findNodeHandle').mockReturnValue(77);
    await renderScreen(<Sick />);
    expect(focus).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Yes, I have one of these'));
    let node = screen.getByText('Get emergency help now').parent;
    while (node && node.props.accessibilityLiveRegion !== 'assertive') node = node.parent;
    expect(node).toBeTruthy();
    await act(async () => {});
    expect(focus).toHaveBeenCalledWith(77);
  });

  it('GLOW-Sick-31 the two answers read "Yes, I have one of these" and "No, none of these"', async () => {
    await renderScreen(<Sick />);
    expect(screen.getByLabelText('Yes, I have one of these')).toBeTruthy();
    expect(screen.getByLabelText('No, none of these')).toBeTruthy();
    expect(screen.getByLabelText('Yes, I have one of these').props.accessibilityRole).toBe('button');
  });
});
