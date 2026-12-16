import * as router from 'expo-router';
import ManifestAdd from '@/app/ManifestAdd';
import Manifest from '@/app/Manifest';
import ManifestSession from '@/app/ManifestSession';
import { setAudioForTests } from '@/features/zen/audio';
import { empty, useManifest, type Manifestation, type Picture, type Recording } from '@/features/manifest/store';
import { mediaExists, type MediaRef } from '@/lib/media';
import { resetStatus, setStatus } from '@/lib/notify/permissions';
import { create } from '@/lib/record';
import { advance, useTestClock } from '../clock';
import { cacheFile, fakeAudio, settle, storedAudio, type FakeAudio } from '../growAudio';
import { files, queueDocuments, queuePicked, setFreeSpace, wallDate } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

const mockRec = { isRecording: false, durationMillis: 0, uri: null as string | null };
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: () => ({ prepareToRecordAsync: async () => undefined, record: () => undefined, stop: async () => undefined, get uri() { return mockRec.uri; } }),
  useAudioRecorderState: () => ({ isRecording: mockRec.isRecording, durationMillis: mockRec.durationMillis }),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), replace: jest.fn(), remove: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0, isLoaded: false }),
}));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const NOW = '2026-12-10T12:00';
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const item = (p: Partial<Manifestation> = {}): Manifestation =>
  create<Manifestation>({
    id: 'm1', title: 'Calm', titleLocked: false, text: 'I am calm', mode: 'Read', slots: [{ id: 's1', minutes: 13 * 60 }],
    recordingId: null, goalId: null, since: '2026-12-01', countsFrom: '2026-12-01', pausedAt: null, cameTrueAt: null, ...p,
  } as never);
const recording = (media: MediaRef | null, over: Partial<Recording> = {}): Recording =>
  create<Recording>({ id: 'r1', manifestationId: 'm1', media, legacyUri: null, missing: false, secs: 40, source: 'recorded', label: 'Your voice', ...over } as never);
const put = (items: Manifestation[], recordings: Recording[] = [], pictures: Picture[] = []) => useManifest.setState({ ...empty(), items, recordings, pictures });
const pic = (p: Partial<Picture> = {}): Picture =>
  create<Picture>({ title: 'Lisbon', area: 'Travel', media: null, legacyUri: null, missing: false, art: 'shoe', bg: '#fbe0e6', width: 300, height: 300, manifestationIds: [], sort: 0, ...p } as never);
const pushed = () => router.router.push as jest.Mock;

let audio: FakeAudio;
beforeEach(() => {
  useTestClock(NOW);
  useManifest.setState(empty());
  params({});
  pushed().mockClear();
  (router.router.back as jest.Mock).mockClear();
  mockRec.isRecording = false;
  mockRec.durationMillis = 0;
  mockRec.uri = null;
  resetStatus();
  audio = fakeAudio(120);
});
afterEach(() => { setAudioForTests(null); jest.restoreAllMocks(); });

async function openListen() {
  const media = await storedAudio('manifest');
  put([item({ mode: 'Listen', recordingId: 'r1' })], [recording(media)]);
  params({ id: 'm1', slotId: 's1' });
  const view = await renderScreen(<ManifestSession />);
  await settle(act);
  return { view, media };
}

describe('ManifestSession playback (coverage)', () => {
  it('GROW-ManifestSession-12 leaving the screen while playing stops playback and releases the player', async () => {
    const { view } = await openListen();
    await fireEvent.press(screen.getByLabelText('Play recording'));
    await act(async () => { audio.push({ playing: true, currentTime: 2 }); });
    expect(audio.log.plays).toBe(1);
    const removed = audio.log.removed;
    await view.unmount();
    expect(audio.log.removed).toBeGreaterThan(removed);
    expect(audio.log.pauses).toBeGreaterThan(0);
  });

  it('GROW-ManifestSession-13 a call pauses the recording, it is not counted as heard, and focus gain does not resume', async () => {
    await openListen();
    await fireEvent.press(screen.getByLabelText('Play recording'));
    await act(async () => { audio.push({ playing: true, currentTime: 2 }); });
    const plays = audio.log.plays;
    const removed = audio.log.removed;
    await act(async () => { audio.emit('transient'); });
    expect(audio.log.removed).toBe(removed);
    expect(screen.getByText('Paused. Tap play when you are ready.')).toBeTruthy();
    expect(screen.getByLabelText('Play recording')).toBeTruthy();
    expect(useManifest.getState().marks.some((m) => m.heard)).toBe(false);
    await act(async () => { audio.push({ playing: false, currentTime: 2 }); });
    expect(audio.log.plays).toBe(plays);
    expect(screen.getByLabelText('Play recording')).toBeTruthy();
  });

  it('GROW-ManifestSession-14 unplugging headphones pauses the recording', async () => {
    await openListen();
    await fireEvent.press(screen.getByLabelText('Play recording'));
    await act(async () => { audio.push({ playing: true, currentTime: 2 }); });
    const pauses = audio.log.pauses;
    await act(async () => { audio.emit('noisy'); });
    expect(audio.log.pauses).toBeGreaterThan(pauses);
    expect(screen.getByText('Paused. Tap play when you are ready.')).toBeTruthy();
    expect(screen.getByLabelText('Play recording')).toBeTruthy();
  });
});

describe('ManifestSession layout and reading (coverage)', () => {
  it('GROW-ManifestSession-16 a 300 character statement sits in the scrolling area and the done button is outside it', async () => {
    const text = `I am ${'calm and steady '.repeat(19)}`.slice(0, 300).trim();
    expect(text.length).toBeGreaterThan(280);
    put([item({ text })]);
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    const statement = screen.getByRole('header', { name: text });
    const scrolls = (n: typeof statement | null): boolean => (n ? n.type === 'RCTScrollView' || scrolls(n.parent) : false);
    expect(scrolls(statement)).toBe(true);
    const done = screen.getByRole('button', { name: 'Read it to finish' });
    expect(scrolls(done)).toBe(false);
  });

  it('GROW-ManifestSession-17 a screen reader meets title, statement, switch, then done, and hears why done is off', async () => {
    put([item()]);
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    const tree = JSON.stringify(screen.toJSON());
    const at = (needle: string) => tree.indexOf(needle);
    const order = [at('"Calm"'), at('"I am calm"'), at('"I read it"'), at('"Read it to finish"')];
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const done = screen.getByRole('button', { name: 'Read it to finish' });
    expect(done.props.accessibilityHint).toBe('Read it to finish');
    expect(done.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('GROW-ManifestSession-18 a picture whose file is gone shows an icon tile with its title', async () => {
    const gone: MediaRef = { id: 'x', path: 'media/vision/x.jpg', kind: 'photo', mime: 'image/jpeg', bytes: 5, createdAt: 1 };
    put([item()], [], [pic({ title: 'Porto trip', art: null, media: gone, manifestationIds: ['m1'] })]);
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    expect(await screen.findByText('Photo missing')).toBeTruthy();
    expect(screen.getByText('Porto trip')).toBeTruthy();
  });
});

describe('ManifestAdd (coverage)', () => {
  it('GROW-ManifestAdd-09 a 300 character statement is kept whole and shows no counter', async () => {
    await renderScreen(<ManifestAdd />);
    const field = screen.getByLabelText('I am');
    expect(field.props.maxLength).toBeUndefined();
    await fireEvent.changeText(field, 'a'.repeat(300));
    expect(screen.queryByText('300/280')).toBeNull();
    expect(screen.queryByText(/^\d+\/\d+$/)).toBeNull();
    expect(screen.getByLabelText('I am').props.value).toHaveLength(300);
  });

  it('GROW-ManifestAdd-11 a recording that reaches 10 minutes stops, says so, and the file is kept', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByLabelText('Start recording'));
    await settle(act);
    expect(audio.controller.isRecording).toBe(true);
    mockRec.uri = cacheFile('Rec/long.m4a', 60);
    mockRec.isRecording = true;
    mockRec.durationMillis = 10 * 60 * 1000;
    await fireEvent.changeText(screen.getByLabelText('I am'), 'x');
    await waitFor(() => expect(screen.getByText('Stopped at 10 minutes.')).toBeTruthy());
    expect(audio.controller.isRecording).toBe(false);
    await waitFor(() => expect(Object.keys(files()).some((k) => k.includes('/media/tmp/manifest-'))).toBe(true));
  });

  it('GROW-ManifestAdd-12 Record over an existing recording asks first, and the old file stays until Save', async () => {
    const media = await storedAudio('manifest');
    put([item({ mode: 'Listen', recordingId: 'r1' })], [recording(media)]);
    params({ id: 'm1' });
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByLabelText('Start recording'));
    expect(screen.getByText('Replace your recording?')).toBeTruthy();
    expect(audio.controller.isRecording).toBe(false);
    expect(await mediaExists(media)).toBe(true);
    await fireEvent.press(screen.getByText('Keep it'));
    expect(audio.controller.isRecording).toBe(false);
    expect(await mediaExists(media)).toBe(true);
    expect(useManifest.getState().recordings[0].media?.path).toBe(media.path);
  });

  it('GROW-ManifestAdd-16 replacing the recording in edit mode deletes the old file after Save and keeps the new one', async () => {
    const old = await storedAudio('manifest', 'old.m4a');
    put([item({ mode: 'Listen', recordingId: 'r1' })], [recording(old)]);
    params({ id: 'm1' });
    audio.setDuration(30);
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByLabelText('Remove the recording'));
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile('DocumentPicker/new.m4a', 80), name: 'new.m4a', size: 80, mimeType: 'audio/mp4' }] });
    await fireEvent.press(screen.getByLabelText('Pick an audio file'));
    await waitFor(() => expect(screen.getByText(/^new, 0:30$/)).toBeTruthy());
    expect(await mediaExists(old)).toBe(true);
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().recordings.some((r) => r.media?.path !== old.path)).toBe(true));
    const now = useManifest.getState().recordings;
    expect(now).toHaveLength(1);
    expect(now[0].media?.path).toMatch(/^media\/manifest\//);
    await waitFor(async () => expect(await mediaExists(old)).toBe(false));
    expect(await mediaExists(now[0].media as MediaRef)).toBe(true);
  });

  it('GROW-ManifestAdd-17 saving with notifications denied still saves, goes back, and Manifest shows Reminders are off', async () => {
    setStatus({ permission: 'denied' });
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().items).toHaveLength(1));
    expect(router.router.back).toHaveBeenCalled();
    await renderScreen(<Manifest />);
    expect(screen.getByText('Reminders are off. Turn them on in Settings')).toBeTruthy();
    expect(screen.getByText('Open settings')).toBeTruthy();
  });

  it('GROW-ManifestAdd-20 pictures added from the vision board link count in the tile and Cancel removes them', async () => {
    await renderScreen(<ManifestAdd />);
    expect(screen.getByLabelText('Vision board, 0 pictures')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Vision board, 0 pictures'));
    const forId = (pushed().mock.calls.at(-1)?.[0] as { params: { for: string } }).params.for;
    expect(forId).toBeTruthy();
    advance(1000);
    await act(async () => { useManifest.getState().addPictures([pic({ manifestationIds: [forId], sort: 0 }), pic({ title: 'Two', manifestationIds: [forId], sort: 1 })]); });
    expect(screen.getByLabelText('Vision board, 2 pictures')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^(Back|Cancel)/));
    await waitFor(() => expect(useManifest.getState().pictures).toHaveLength(0));
  });

  it('GROW-ManifestAdd-21 with under 50 MB free, Record says Not enough space to record and does not start', async () => {
    setFreeSpace(20 * 1024 * 1024);
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByLabelText('Start recording'));
    await settle(act);
    expect(screen.getByText('Not enough space to record')).toBeTruthy();
    expect(audio.controller.isRecording).toBe(false);
  });

  it('GROW-ManifestAdd-22 Count today too shows once a chosen time has passed, starts off, and decides when counting starts', async () => {
    await renderScreen(<ManifestAdd />);
    expect(screen.queryByText('Count today too')).toBeNull();
    queuePicked(wallDate(2026, 12, 10, 6 * 60 + 30));
    await fireEvent.press(screen.getAllByLabelText(/^Time 1/)[0]);
    expect(screen.getByText('Count today too')).toBeTruthy();
    expect(screen.getByRole('switch', { name: /Count today too/ }).props.accessibilityState.checked).toBe(false);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().items).toHaveLength(1));
    expect(useManifest.getState().items[0].countsFrom).toBe('2026-12-11');
  });

  it('GROW-ManifestAdd-23 a screen reader gets the field label, record buttons, time rows and Remove with the times', async () => {
    await renderScreen(<ManifestAdd />);
    expect(screen.getByLabelText('I am')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start recording' })).toBeTruthy();
    const time = screen.getAllByRole('button', { name: /^Time 1, afternoon, 1:00 pm$/ })[0];
    expect(time.props.accessibilityHint).toBe('Opens a time picker');
    expect(screen.getByRole('button', { name: 'Remove 1:00 pm' })).toBeTruthy();
    mockRec.isRecording = true;
    mockRec.durationMillis = 12_000;
    await fireEvent.changeText(screen.getByLabelText('I am'), 'x');
    expect(screen.getByRole('button', { name: 'Stop recording, 0:12 so far' })).toBeTruthy();
  });

  const pickFile = (secs: number, name = 'voice.m4a') => {
    audio.setDuration(secs);
    queueDocuments({ canceled: false, assets: [{ uri: cacheFile(`DocumentPicker/${name}`, 90), name, size: 90, mimeType: 'audio/mp4' }] });
    return fireEvent.press(screen.getByLabelText('Pick an audio file'));
  };
  const stored = () => Object.keys(files()).filter((k) => k.includes('/media/') && !k.endsWith('draft.json'));

  it('GROW-ManifestAdd-13 a 90 minute file is refused with the length message and nothing stays on the phone', async () => {
    await renderScreen(<ManifestAdd />);
    await pickFile(90 * 60);
    expect(await screen.findByText('That file is too long for a manifestation. Pick one under 60 minutes')).toBeTruthy();
    expect(stored()).toEqual([]);
    expect(screen.getByText('No recording yet')).toBeTruthy();
  });

  it('GROW-ManifestAdd-14 a valid file is kept in media/manifest, not the cache, with a relative path', async () => {
    await renderScreen(<ManifestAdd />);
    await pickFile(30, 'calm.m4a');
    await waitFor(() => expect(screen.getByText('calm, 0:30')).toBeTruthy());
    await fireEvent.press(screen.getByText('Listen'));
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().recordings).toHaveLength(1));
    const ref = useManifest.getState().recordings[0].media as MediaRef;
    expect(ref.path).toMatch(/^media\/manifest\/[^/]+\.m4a$/);
    expect(ref.path).not.toMatch(/cache|file:|^\//);
    expect(stored().some((k) => k.endsWith(ref.path))).toBe(true);
    expect(Object.keys(files()).filter((k) => k.includes('/cache/'))).toEqual([]);
  });
});
