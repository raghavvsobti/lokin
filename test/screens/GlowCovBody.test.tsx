import { router } from 'expo-router';
import { PixelRatio, Platform } from 'react-native';

import Body from '@/app/Body';
import Emergency from '@/app/Emergency';
import { empty as emptyGlow, useGlow, type Illness } from '@/features/glow/store';
import { empty as emptyGym, useGym, type GymSession } from '@/features/gym/store';
import { registry } from '@/lib/registry';
import { addDays, dayKey } from '@/lib/time';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { queuePicked, setLocale, wallDate } from '../mocks';

const params = (jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock }).useLocalSearchParams;

afterEach(() => jest.restoreAllMocks());
beforeEach(() => {
  jest.clearAllMocks();
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  setLocale({ languageTag: 'en-US', regionCode: 'US', firstWeekday: 1 });
  params.mockReturnValue({});
  useGlow.setState(emptyGlow());
  useGym.setState(emptyGym());
});

const ill = (id: string, symptom: Illness['symptom'], start: number, end: number | null, note = ''): Illness => ({
  id, createdAt: start, updatedAt: start, deletedAt: null, symptom, startedAt: start, endedAt: end, worse: false, note,
});
const at = (y: number, m: number, d: number, h: number) => Date.UTC(y, m - 1, d, h);

describe('Body', () => {
  it('GLOW-Body-01 with no body data the stats read "–", there is no steps column and the note says sleep is logged by hand', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderScreen(<Body />);
    expect(screen.getAllByText('–')).toHaveLength(3);
    expect(screen.getByText('last night')).toBeTruthy();
    expect(screen.getByText('avg, 7 nights')).toBeTruthy();
    expect(screen.queryByText('steps')).toBeNull();
    expect(screen.getByText('gym')).toBeTruthy();
    expect(screen.getByText('Log sleep by hand for now. Tap a day under the stars to change it. Health Connect sync comes later.')).toBeTruthy();
  });

  it('GLOW-Body-01b on iPhone the note does not promise Health Connect', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderScreen(<Body />);
    expect(screen.getByText('Log sleep by hand. Tap a day under the stars to change it.')).toBeTruthy();
    expect(screen.queryByText(/Health Connect/)).toBeNull();
    expect(screen.queryByText('Connect Health Connect')).toBeNull();
  });

  it('GLOW-Body-02 with no nights the card shows an empty state, no fake chart, and never "0h 00m"', async () => {
    await renderScreen(<Body />);
    expect(screen.getByTestId('sleep-empty')).toBeTruthy();
    expect(screen.getByText('No nights logged yet')).toBeTruthy();
    expect(screen.queryByLabelText(/^Sleep per night/)).toBeNull();
    expect(screen.queryByText(/0h 00m/)).toBeNull();
  });

  it('GLOW-Body-20 Log last night: + 15m twice from 7h 30m saves 8h 00m and fills the sky', async () => {
    await renderScreen(<Body />);
    await act(async () => { fireEvent.press(screen.getByText('Log last night')); });
    expect(screen.getByText('Last night, how long?')).toBeTruthy();
    expect(screen.getByText('7h 30m')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('+ 15m')); });
    await act(async () => { fireEvent.press(screen.getByText('+ 15m')); });
    await act(async () => { fireEvent.press(screen.getByText('Save')); });
    const night = useGlow.getState().body.find((b) => b.day === dayKey());
    expect(night).toMatchObject({ sleepMin: 480, source: 'manual' });
    expect(screen.getAllByText('8h 00m').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('sleep-empty')).toBeNull();
    expect(screen.getByLabelText(/^Sleep per night/)).toBeTruthy();
    expect(screen.getByText('Change last night')).toBeTruthy();
  });

  it('GLOW-Body-21 tapping a day under the stars edits that night; a preset sets whole hours; Clear removes it', async () => {
    useGlow.getState().logSleep(dayKey(), 420);
    await renderScreen(<Body />);
    const before = addDays(dayKey(), -1);
    await act(async () => { fireEvent.press(screen.getByLabelText(/^The night before, not logged/)); });
    await act(async () => { fireEvent.press(screen.getByText('6h')); });
    await act(async () => { fireEvent.press(screen.getByText('Save')); });
    expect(useGlow.getState().body.find((b) => b.day === before)?.sleepMin).toBe(360);
    expect(screen.getByText('6h 30m')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByLabelText(/^The night before, 6h 00m/)); });
    await act(async () => { fireEvent.press(screen.getByText('Clear this night')); });
    expect(useGlow.getState().body.find((b) => b.day === before)?.sleepMin).toBeNull();
  });

  it('GLOW-Body-03 the last session (Tue, 52 min) reads "52m" with the label "gym, Tue"', async () => {
    const start = at(2026, 12, 8, 9);
    const s: GymSession = { id: 's1', createdAt: start, updatedAt: start, deletedAt: null, date: '2026-12-08', dayIndex: 0, type: 'Push', startedAt: start, endedAt: start + 52 * 60_000, status: 'done', sets: [], restEndsAt: null, restNext: '' };
    useGym.setState({ sessions: [s] });
    await renderScreen(<Body />);
    expect(screen.getByText('52m')).toBeTruthy();
    expect(screen.getByText('gym, Tue')).toBeTruthy();
  });

  it('GLOW-Body-04 illnesses from Jul and Oct 2026 show the year and inclusive day counts', async () => {
    useGlow.setState({ illnesses: [
      ill('a', 'Fever', at(2026, 7, 10, 9), at(2026, 7, 14, 18), 'Rest'),
      ill('b', 'Acidity', at(2026, 10, 2, 9), at(2026, 10, 3, 18)),
    ] });
    await renderScreen(<Body />);
    expect(screen.getByText('July 2026')).toBeTruthy();
    expect(screen.getByText('October 2026')).toBeTruthy();
    expect(screen.getByText('5 days. Rest')).toBeTruthy();
    expect(screen.getByText('2 days')).toBeTruthy();
  });

  it('GLOW-Body-05 tapping a row, editing the note and the end date saves and the row updates', async () => {
    useGlow.setState({ illnesses: [ill('a', 'Fever', at(2026, 7, 10, 9), at(2026, 7, 14, 18), 'Rest')] });
    await renderScreen(<Body />);
    await fireEvent.press(screen.getByText('Fever'));
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Rest and tea');
    queuePicked(wallDate(2026, 7, 16));
    await fireEvent.press(screen.getByLabelText(/^Ended/));
    await fireEvent.press(screen.getByText('Save'));
    const saved = useGlow.getState().illnesses[0];
    expect(saved.note).toBe('Rest and tea');
    expect(new Date(saved.endedAt!).getUTCDate()).toBe(16);
    expect(await screen.findByText('7 days. Rest and tea')).toBeTruthy();
  });

  it('GLOW-Body-06 Delete and confirm tombstones the entry and Undo restores it', async () => {
    useGlow.setState({ illnesses: [ill('a', 'Fever', at(2026, 7, 10, 9), at(2026, 7, 14, 18), 'Rest')] });
    await renderScreen(<><Body /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Fever'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(await screen.findByText('Delete this entry?')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Delete').slice(-1)[0]);
    expect(useGlow.getState().illnesses[0].deletedAt).not.toBeNull();
    expect(screen.queryByText('5 days. Rest')).toBeNull();
    await fireEvent.press(await screen.findByLabelText('Undo'));
    expect(useGlow.getState().illnesses[0].deletedAt).toBeNull();
    expect(await screen.findByText('5 days. Rest')).toBeTruthy();
  });
});

describe('Emergency editing', () => {
  it('GLOW-Emergency-05 choosing O+ in the blood picker saves it and the row reads "O+"', async () => {
    await renderScreen(<Emergency />);
    await fireEvent.press(screen.getByLabelText('Blood group, add'));
    await fireEvent.press(screen.getByText('O+'));
    expect(useGlow.getState().card.blood).toBe('O+');
    expect(screen.getByLabelText('Blood group, O+')).toBeTruthy();
  });

  it('GLOW-Emergency-06 typing in Allergies and tapping elsewhere does not save, Done does', async () => {
    await renderScreen(<Emergency />);
    await fireEvent.press(screen.getByLabelText('Allergies, add'));
    await fireEvent.changeText(screen.getByLabelText('Allergies'), 'Peanuts');
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(useGlow.getState().card.allergies).toEqual([]);
    await fireEvent.press(await screen.findByText('Discard'));
    expect(useGlow.getState().card.allergies).toEqual([]);
    await fireEvent.press(screen.getByLabelText('Allergies, add'));
    await fireEvent.changeText(screen.getByLabelText('Allergies'), 'Peanuts');
    expect(useGlow.getState().card.allergies).toEqual([]);
    await fireEvent.press(screen.getByText('Done'));
    expect(useGlow.getState().card.allergies).toEqual(['Peanuts']);
  });

  it('GLOW-Emergency-07 back with an unsaved edit asks "Keep your changes?"', async () => {
    await renderScreen(<Emergency />);
    await fireEvent.press(screen.getByLabelText('Conditions, add'));
    expect(screen.queryByText('Keep your changes?')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Conditions'), 'Asthma');
    let node = screen.getByLabelText('Close').parent;
    while (node && !node.props.onRequestClose) node = node.parent;
    expect(node).toBeTruthy();
    await act(async () => { node!.props.onRequestClose(); });
    expect(await screen.findByText('Keep your changes?')).toBeTruthy();
    expect(useGlow.getState().card.conditions).toEqual([]);
    expect(router.back).not.toHaveBeenCalled();
  });

  it('GLOW-Emergency-13 a contact with a name only opens the editor and reads "No number"', async () => {
    useGlow.getState().saveCard({ contacts: { first: { name: 'Sam', phone: '' }, second: { name: '', phone: '' }, doctor: { name: '', phone: '' } } });
    await renderScreen(<Emergency />);
    expect(screen.getByText('No number')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('First contact, Sam, No number'));
    expect(screen.getByLabelText('Name').props.value).toBe('Sam');
    expect(screen.getByLabelText('Phone').props.value).toBe('');
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('GLOW-Emergency-22 at font scale 2 with 300 characters of conditions, text wraps and the call button stays', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const long = Array.from({ length: 40 }, (_, i) => `Cond${String(i).padStart(4, '0')}`).join(' ').slice(0, 300);
    expect(long).toHaveLength(300);
    useGlow.getState().saveCard({ conditions: [long] });
    await renderScreen(<Emergency />);
    const t = screen.getByText(long);
    expect(t.props.numberOfLines).toBeUndefined();
    expect(t.props.ellipsizeMode).toBeUndefined();
    expect(screen.queryAllByText(/./).every((n) => n.props.numberOfLines == null)).toBe(true);
    const call = screen.getByLabelText('Call emergency services, 911');
    const style = typeof call.props.style === 'function' ? call.props.style({ pressed: false }) : call.props.style;
    expect(style.minHeight).toBeGreaterThanOrEqual(64);
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('Emergency blocked Done', () => {
  it('GLOW-Emergency-40 a 1 digit emergency number: Done buzzes, saves nothing and the line is red', async () => {
    await renderScreen(<Emergency />);
    await fireEvent.press(screen.getByLabelText(/^Emergency number, /));
    await fireEvent.changeText(screen.getByLabelText('Emergency number'), '1');
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Done'));
    expect(useGlow.getState().card.numberOverride).toBeNull();
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Use 2 to 5 digits.')).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Emergency number'), '112');
    expect(screen.queryByText('Use 2 to 5 digits.')).toBeNull();
  });
});
