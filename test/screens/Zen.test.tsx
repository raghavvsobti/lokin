import * as router from 'expo-router';
import Meditate from '@/app/Meditate';
import MeditateAdd from '@/app/MeditateAdd';
import MeditatePlay from '@/app/MeditatePlay';
import { empty, useZen, type ZenSession } from '@/features/zen/store';
import { create } from '@/lib/record';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { setLocale } from '../mocks';
import { act, fireEvent, renderScreen, screen } from '../render';

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: false })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: () => ({ record: jest.fn(), stop: jest.fn(), prepareToRecordAsync: jest.fn(), uri: null }),
  useAudioRecorderState: () => ({ isRecording: false, durationMillis: 0 }),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), replace: jest.fn(), remove: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0, isLoaded: false }),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
const mockMotion = { reduce: false };
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => mockMotion.reduce, default: require('../reanimated-stub').default }));

const NOW = '2026-12-10T12:00'; // a Thursday
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const sess = (p: Partial<ZenSession> = {}): ZenSession =>
  create<ZenSession>({ id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, loop: false, media: null, legacyUri: null, missing: false, origin: 'morning-calm.mp3', bytes: 1000, lastPlayedAt: null, sample: false, ...p } as never);
const put = (sessions: ZenSession[], extra: Partial<ReturnType<typeof empty>> = {}) => useZen.setState({ ...empty(), sessions, ...extra });
const day = (iso: string) => ({ id: iso, day: iso, secs: 0, createdAt: 1, updatedAt: 1, deletedAt: null });

beforeEach(() => {
  useTestClock(NOW);
  setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD', firstWeekday: 1 });
  useZen.setState(empty());
  mockMotion.reduce = false;
  params({});
  (router.router.push as jest.Mock).mockClear();
});

describe('Meditate', () => {
  it('GROW-Meditate-01 a fresh install shows 0 days, No sessions yet and no sample rows', async () => {
    await renderScreen(<Meditate />);
    expect(screen.getByText('0 days')).toBeTruthy();
    expect(screen.getByText('No sessions yet')).toBeTruthy();
    expect(screen.getByText('Add a session')).toBeTruthy();
    expect(screen.queryByText('Morning calm')).toBeNull();
  });

  it('GROW-Meditate-06 the goal row opens a sheet from 5 to 60 and does not cycle', async () => {
    await renderScreen(<Meditate />);
    await fireEvent.press(screen.getByText('Daily goal'));
    expect(screen.getByText('5 min')).toBeTruthy();
    expect(screen.getByText('60 min')).toBeTruthy();
    await fireEvent.press(screen.getByText('20 min'));
    expect(useZen.getState().goalHistory.at(-1)?.goalMin).toBe(20);
    expect(useZen.getState().baseGoalMin).toBe(10);
  });

  it('GROW-Meditate-09 shows "4 of 10 min today" and a lit day label with minutes', async () => {
    put([], { log: [{ ...day('2026-12-10'), secs: 240 }, { ...day('2026-12-07'), secs: 720 }] });
    await renderScreen(<Meditate />);
    expect(screen.getByText('4 of 10 min today')).toBeTruthy();
    expect(screen.getByLabelText('Mon 7, 12 minutes, lit')).toBeTruthy();
  });

  it('GROW-Meditate-08 a Sunday week start begins the strip on Sunday', async () => {
    setLocale({ firstWeekday: 7 });
    await renderScreen(<Meditate />);
    expect(screen.getByLabelText(/^Sun 6,/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Mon 7,/)).toBeTruthy();
  });

  it('GROW-Meditate-11 the row has no file extension and a long name wraps in full', async () => {
    const long = 'A very long name for a meditation that goes on and on and on forever';
    put([sess({ name: long })]);
    await renderScreen(<Meditate />);
    expect(screen.getByText(long)).toBeTruthy();
    expect(screen.queryByText(/\.mp3/)).toBeNull();
  });

  it('GROW-Meditate-10 Delete asks first, hides the row, and Undo restores it', async () => {
    put([sess()]);
    await renderScreen(<><Meditate /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Options for Morning calm'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete this session?')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Delete').slice(-1)[0]);
    expect(useZen.getState().sessions[0].deletedAt).not.toBeNull();
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useZen.getState().sessions[0].deletedAt).toBeNull();
  });

  it('GROW-Meditate-14 the reminder row reads Off when no reminder is set', async () => {
    await renderScreen(<Meditate />);
    expect(screen.getByText('Off')).toBeTruthy();
  });

  it('GROW-Meditate-16 a session whose file is missing says so', async () => {
    put([sess({ missing: true })]);
    await renderScreen(<Meditate />);
    expect(screen.getByText('Cannot play, file is missing')).toBeTruthy();
  });
});

describe('MeditatePlay', () => {
  it('GROW-MeditatePlay-01 an unknown id says That session is gone with a Back button, and plays nothing', async () => {
    put([sess()]);
    params({ id: 'nope' });
    await renderScreen(<MeditatePlay />);
    expect(screen.getByText('That session is gone')).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
    expect(screen.queryByLabelText('Pause')).toBeNull();
  });

  it('GROW-MeditatePlay-13 a session with no file offers Pick the file again and Remove', async () => {
    put([sess()]);
    params({ id: 'z1' });
    await renderScreen(<MeditatePlay />);
    expect(screen.getByText('Cannot play, the file is missing')).toBeTruthy();
    expect(screen.getByText('Pick the file again')).toBeTruthy();
    expect(screen.getByText('Remove')).toBeTruthy();
  });

  it('GROW-MeditatePlay-10 reduce motion shows a still circle with Breathe slowly', async () => {
    mockMotion.reduce = true;
    put([sess({ sample: true })]);
    params({ id: 'z1' });
    await renderScreen(<MeditatePlay />);
    expect(screen.getByText('Breathe slowly')).toBeTruthy();
    expect(screen.queryByText('Breathe in')).toBeNull();
  });

  it('GROW-MeditatePlay-15 controls are labelled and the skip buttons are 56 point circles', async () => {
    put([sess({ sample: true })]);
    params({ id: 'z1' });
    await renderScreen(<MeditatePlay />);
    const back15 = screen.getByLabelText('Back 15 seconds');
    const style = (Array.isArray(back15.props.style) ? Object.assign({}, ...back15.props.style.flat()) : back15.props.style) as { width: number; height: number; borderRadius: number };
    expect(style).toMatchObject({ width: 56, height: 56, borderRadius: 28 });
    expect(screen.getByLabelText('Forward 15 seconds')).toBeTruthy();
    expect(screen.getByLabelText('Play')).toBeTruthy();
  });

  it('GROW-MeditatePlay-23 a sample session shows its badge and credits nothing', async () => {
    put([sess({ sample: true })]);
    params({ id: 'z1' });
    await renderScreen(<MeditatePlay />);
    expect(screen.getByText('Sample, no sound')).toBeTruthy();
    expect(useZen.getState().log).toHaveLength(0);
  });
});

describe('MeditateAdd', () => {
  it('GROW-MeditateAdd-01 Save with no file asks for one', async () => {
    await renderScreen(<MeditateAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Pick an audio file from your phone first.')).toBeTruthy();
  });

  it('GROW-MeditateAdd-09 the streak row reads the live goal and opens the goal sheet', async () => {
    put([], { baseGoalMin: 20 });
    await renderScreen(<MeditateAdd />);
    expect(screen.getByText('20 min')).toBeTruthy();
    await fireEvent.press(screen.getByText('Counts for streak after'));
    expect(screen.getByText('Daily goal')).toBeTruthy();
  });

  it('GROW-MeditateAdd-10 the fade row is a switch', async () => {
    await renderScreen(<MeditateAdd />);
    const row = screen.getByRole('switch');
    expect(row.props.accessibilityState.checked).toBe(true);
    await fireEvent.press(row);
    expect(screen.getByRole('switch').props.accessibilityState.checked).toBe(false);
  });

  it('GROW-MeditateAdd-13 an edit of a session with a missing file says File missing', async () => {
    put([sess({ missing: true })]);
    params({ id: 'z1' });
    await renderScreen(<MeditateAdd />);
    expect(screen.getByText('File missing. Pick it again')).toBeTruthy();
  });

  it('GROW-MeditateAdd-14 Cancel after edits asks to discard', async () => {
    await renderScreen(<MeditateAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Evening');
    await fireEvent.press(screen.getByLabelText(/Cancel/));
    expect(screen.getByText('Discard this session?')).toBeTruthy();
    await act(async () => undefined);
  });

  it('GROW-MeditateAdd-17 a name over 60 characters is not limited by the field', async () => {
    await renderScreen(<MeditateAdd />);
    expect(screen.getByLabelText('Name').props.maxLength).toBeUndefined();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('MeditateAdd blocked Save', () => {
  it('GROW-MeditateAdd-40 no file: Save buzzes, saves nothing and the line is red', async () => {
    await renderScreen(<MeditateAdd />);
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useZen.getState().sessions).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Pick an audio file from your phone first.')).toBe(true);
  });
});
