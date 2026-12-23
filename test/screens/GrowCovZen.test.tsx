import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import * as router from 'expo-router';
import Meditate from '@/app/Meditate';
import MeditateAdd from '@/app/MeditateAdd';
import MeditatePlay from '@/app/MeditatePlay';
import { planZen } from '@/features/zen/planners';
import { setAudioForTests } from '@/features/zen/audio';
import { empty, useZen, type ZenSession } from '@/features/zen/store';
import { mediaExists, type MediaRef } from '@/lib/media';
import { create } from '@/lib/record';
import { advance, useTestClock } from '../clock';
import { cacheFile, fakeAudio, settle, storedAudio, type FakeAudio } from '../growAudio';
import { files, queueDocuments, queuePicked, setFreeSpace, wallDate } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const NOW = '2026-12-10T12:00';
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const sess = (p: Partial<ZenSession> = {}): ZenSession =>
  create<ZenSession>({ id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, loop: false, media: null, legacyUri: null, missing: false, origin: 'morning-calm.mp3', bytes: 1000, lastPlayedAt: null, sample: false, ...p } as never);
const put = (sessions: ZenSession[], extra: Partial<ReturnType<typeof empty>> = {}) => useZen.setState({ ...empty(), sessions, ...extra });
const day = (iso: string, secs: number) => ({ id: iso, day: iso, secs, createdAt: 1, updatedAt: 1, deletedAt: null });
const lastBuzz = () => (Haptics.notificationAsync as jest.Mock).mock.calls.filter((c) => c[0] === 'success').length;

let audio: FakeAudio;
beforeEach(() => {
  useTestClock(NOW);
  useZen.setState(empty());
  params({});
  (router.router.back as jest.Mock).mockClear();
  (Haptics.notificationAsync as jest.Mock).mockClear();
  (activateKeepAwakeAsync as jest.Mock).mockClear();
  (deactivateKeepAwake as jest.Mock).mockClear();
  audio = fakeAudio(600);
});
afterEach(() => { setAudioForTests(null); jest.restoreAllMocks(); });

describe('Meditate (coverage)', () => {
  it('GROW-Meditate-07 the hero, the Add row and the Play line all show the same goal minutes', async () => {
    put([sess({ sample: true })], { baseGoalMin: 20 });
    const hero = await renderScreen(<Meditate />);
    expect(screen.getByText('Zen streak. 20 min a day keeps it lit')).toBeTruthy();
    expect(screen.getByText('0 of 20 min today')).toBeTruthy();
    await hero.unmount();
    const add = await renderScreen(<MeditateAdd />);
    expect(screen.getByText('20 min')).toBeTruthy();
    await add.unmount();
    params({ id: 'z1' });
    await renderScreen(<MeditatePlay />);
    expect(screen.getByText('Counts toward your zen streak after 20 minutes a day. Plays with the screen off.')).toBeTruthy();
  });

  it('GROW-Meditate-17 a day in the week strip reads its weekday, date, minutes and lit state', async () => {
    put([], { log: [day('2026-12-07', 12 * 60), day('2026-12-08', 4 * 60)] });
    await renderScreen(<Meditate />);
    expect(screen.getByLabelText('Mon 7, 12 minutes, lit')).toBeTruthy();
    expect(screen.getByLabelText('Tue 8, 4 minutes, not lit')).toBeTruthy();
  });

  it('GROW-Meditate-19 a 60 character session name wraps and shows in full', async () => {
    const long = 'N'.repeat(10) + ' calm evening wind down for a long restful night ok'.slice(0, 50);
    expect(long).toHaveLength(60);
    put([sess({ name: long })]);
    await renderScreen(<Meditate />);
    const name = screen.getByText(long);
    expect(name.props.numberOfLines).toBeUndefined();
  });
});

describe('MeditatePlay (coverage)', () => {
  async function open(over: Partial<ZenSession> = {}, extra: Partial<ReturnType<typeof empty>> = {}) {
    const media = await storedAudio('zen', 'calm.mp3');
    put([sess({ media, secs: 600, ...over })], extra);
    params({ id: 'z1' });
    const view = await renderScreen(<MeditatePlay />);
    await settle(act);
    await act(async () => { audio.push({}); }); // the device reports the file as loaded
    return { view, media };
  }

  it('GROW-MeditatePlay-07 when another app holds focus at the start it stays paused with the message, and Play tries again', async () => {
    await open();
    expect(audio.log.plays).toBe(1);
    await act(async () => { audio.emit('transient'); });
    expect(screen.getByText('Paused. Another app took over')).toBeTruthy();
    expect(screen.getByLabelText('Play')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Play'));
    expect(audio.log.plays).toBe(2);
  });

  it('GROW-MeditatePlay-09 crossing the goal buzzes once, says Goal done, and the streak is 1 day', async () => {
    await open({}, { baseGoalMin: 5, log: [day('2026-12-10', 296)] });
    expect(screen.queryByText(/^Goal done/)).toBeNull();
    await act(async () => { audio.push({ playing: true, currentTime: 0 }); });
    advance(6000);
    await act(async () => { audio.push({ playing: true, currentTime: 6 }); });
    await act(async () => { audio.push({ playing: false, currentTime: 6 }); });
    expect(useZen.getState().log.find((l) => l.day === '2026-12-10')?.secs).toBe(302);
    expect(screen.getByText('Goal done. Streak 1 day')).toBeTruthy();
    expect(lastBuzz()).toBe(1);
    advance(6000);
    await act(async () => { audio.push({ playing: true, currentTime: 6 }); });
    await act(async () => { audio.push({ playing: true, currentTime: 12 }); advance(1000); });
    expect(lastBuzz()).toBe(1);
  });

  it('GROW-MeditatePlay-12 when the file ends a Done summary shows with Again and Close', async () => {
    await open();
    await act(async () => { audio.push({ playing: true, currentTime: 0 }); });
    advance(3000);
    await act(async () => { audio.push({ playing: true, currentTime: 3 }); });
    advance(500);
    await act(async () => { audio.push({ playing: false, currentTime: 600, didJustFinish: true }); });
    expect(screen.getByText(/^Done\. 0:03 listened$/)).toBeTruthy();
    expect(screen.getByText('Again')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Close').slice(-1)[0]);
    expect(router.router.back).toHaveBeenCalled();
  });

  it('GROW-MeditatePlay-14 a file that does not load in 8 seconds shows an error with Retry', async () => {
    audio = fakeAudio(600, { loaded: false });
    await open();
    expect(screen.queryByText('Retry')).toBeNull();
    await act(async () => { advance(8100); });
    expect(screen.getByText('Cannot play this file')).toBeTruthy();
    const created = audio.log.created;
    await fireEvent.press(screen.getByText('Retry'));
    await settle(act);
    expect(audio.log.created).toBeGreaterThan(created);
  });

  it('GROW-MeditatePlay-16 the back and forward buttons are 56 point circles', async () => {
    put([sess({ sample: true })]);
    params({ id: 'z1' });
    await renderScreen(<MeditatePlay />);
    for (const label of ['Back 15 seconds', 'Forward 15 seconds']) {
      const el = screen.getByLabelText(label);
      const style = (Array.isArray(el.props.style) ? Object.assign({}, ...el.props.style.flat()) : el.props.style) as { width: number; height: number; borderRadius: number };
      expect(style).toMatchObject({ width: 56, height: 56, borderRadius: 28 });
    }
  });

  it('GROW-MeditatePlay-17 leaving while playing stops playback, clears the lock screen control and releases keep awake', async () => {
    const { view } = await open();
    await act(async () => { audio.push({ playing: true, currentTime: 1 }); });
    expect(activateKeepAwakeAsync).toHaveBeenCalledWith('zen-play');
    expect(audio.log.lock).toEqual([true]);
    await view.unmount();
    expect(audio.log.lock).toEqual([true, false]);
    expect(audio.log.removed).toBeGreaterThan(0);
    expect(deactivateKeepAwake).toHaveBeenCalledWith('zen-play');
  });
});

describe('MeditateAdd (coverage)', () => {
  const pick = (name: string, opts: { size?: number; mime?: string; secs?: number } = {}) => {
    audio.setDuration(opts.secs ?? 600);
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile(`DocumentPicker/${name}`, 90), name, size: opts.size ?? 90, mimeType: opts.mime ?? 'audio/mpeg' }] });
    return fireEvent.press(screen.getByLabelText('Pick audio file'));
  };
  const stored = () => Object.keys(files()).filter((k) => k.includes('/media/') && !k.endsWith('draft.json'));

  it('GROW-MeditateAdd-02 a picked file with the name cleared says Give the session a name', async () => {
    await renderScreen(<MeditateAdd />);
    await pick('morning-calm.mp3');
    await waitFor(() => expect(screen.getByDisplayValue('Morning calm')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Name'), '');
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Give the session a name.')).toBeTruthy();
    expect(useZen.getState().sessions).toHaveLength(0);
  });

  it('GROW-MeditateAdd-04 a saved session keeps a copy in media/zen with a relative path, its origin name and its size', async () => {
    await renderScreen(<MeditateAdd />);
    await pick('morning-calm.mp3');
    await waitFor(() => expect(screen.getByDisplayValue('Morning calm')).toBeTruthy());
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useZen.getState().sessions).toHaveLength(1));
    const s = useZen.getState().sessions[0];
    expect(s.media?.path).toMatch(/^media\/zen\/[^/]+\.mp3$/);
    expect(s.media?.path).not.toMatch(/cache|file:|^\//);
    expect(s).toMatchObject({ origin: 'morning-calm.mp3', bytes: 90, name: 'Morning calm', secs: 600 });
    expect(stored().some((k) => k.endsWith(s.media?.path ?? 'x'))).toBe(true);
    expect(Object.keys(files()).filter((k) => k.includes('/cache/'))).toEqual([]);
  });

  it('GROW-MeditateAdd-06 a 4 hour file is refused as too big and nothing stays on the phone', async () => {
    await renderScreen(<MeditateAdd />);
    await pick('night.mp3', { secs: 4 * 3600 });
    expect(await screen.findByText('That file is too big for Betterish')).toBeTruthy();
    expect(stored()).toEqual([]);
  });

  it('GROW-MeditateAdd-08 a file that is not audio says Cannot play this file and stores nothing', async () => {
    await renderScreen(<MeditateAdd />);
    await pick('notes.pdf', { mime: 'application/pdf' });
    expect(await screen.findByText('Cannot play this file. Try an mp3, m4a or wav')).toBeTruthy();
    expect(stored()).toEqual([]);
  });

  it('GROW-MeditateAdd-11 the reminder row opens a time picker, and Turn reminder off clears the daily ping', async () => {
    await renderScreen(<MeditateAdd />);
    await fireEvent.press(screen.getByText('Remind me'));
    queuePicked(wallDate(2026, 12, 10, 7 * 60 + 15));
    await fireEvent.press(screen.getByLabelText(/^Reminder time/));
    expect(useZen.getState().reminderMin).toBe(7 * 60 + 15);
    expect(planZen(useZen.getState(), Date.now())).toHaveLength(1);
    await fireEvent.press(screen.getByText('Turn reminder off'));
    expect(useZen.getState().reminderMin).toBeNull();
    expect(planZen(useZen.getState(), Date.now())).toEqual([]);
  });

  it('GROW-MeditateAdd-12 changing the file of a session deletes the old copy after Save and keeps the new one', async () => {
    const old = await storedAudio('zen', 'old.mp3');
    put([sess({ media: old })]);
    params({ id: 'z1' });
    await renderScreen(<MeditateAdd />);
    await settle(act);
    await pick('new.mp3');
    await waitFor(() => expect(screen.getByText(/0:00|10:00/)).toBeTruthy());
    expect(await mediaExists(old)).toBe(true);
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useZen.getState().sessions[0].media?.id).not.toBe(old.id));
    const fresh = useZen.getState().sessions[0].media as MediaRef;
    await waitFor(async () => expect(await mediaExists(old)).toBe(false));
    expect(await mediaExists(fresh)).toBe(true);
  });

  it('GROW-MeditateAdd-15 a name that already exists shows a soft warning and Save still works', async () => {
    put([sess({ name: 'Morning calm' })]);
    await renderScreen(<MeditateAdd />);
    await pick('other.mp3');
    await waitFor(() => expect(screen.getByDisplayValue('Other')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Name'), 'morning calm');
    expect(screen.getByText('You already have a session with this name')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useZen.getState().sessions).toHaveLength(2));
  });

  it('GROW-MeditateAdd-16 with too little free space a 100 MB file says Not enough space and stores nothing', async () => {
    setFreeSpace(120 * 1024 * 1024);
    await renderScreen(<MeditateAdd />);
    await pick('big.mp3', { size: 100 * 1024 * 1024 });
    expect(await screen.findByText('Not enough space')).toBeTruthy();
    expect(stored()).toEqual([]);
  });

  it('GROW-MeditateAdd-18 a screen reader gets the pick button, the file text as one string, selected pills and announced errors', async () => {
    await renderScreen(<MeditateAdd />);
    expect(screen.getByRole('button', { name: 'Pick audio file' })).toBeTruthy();
    expect(screen.getByLabelText('No audio picked. Audio stays on your phone')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Morning', selected: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Sleep', selected: false })).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
