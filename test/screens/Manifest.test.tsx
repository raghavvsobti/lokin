import * as router from 'expo-router';
import Manifest from '@/app/Manifest';
import ManifestAdd from '@/app/ManifestAdd';
import ManifestPing from '@/app/ManifestPing';
import ManifestSession from '@/app/ManifestSession';
import { empty, useManifest, type Manifestation } from '@/features/manifest/store';
import { create } from '@/lib/record';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { queuePicked, wallDate } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: false })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: () => ({ record: jest.fn(), stop: jest.fn(), prepareToRecordAsync: jest.fn(), uri: null }),
  useAudioRecorderState: () => ({ isRecording: false, durationMillis: 0 }),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), replace: jest.fn(), remove: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0, isLoaded: false }),
}));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const NOW = '2026-12-10T12:00';
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const item = (p: Partial<Manifestation> = {}): Manifestation =>
  create<Manifestation>({
    id: 'm1', title: 'Calm', titleLocked: false, text: 'I am calm', mode: 'Read', slots: [{ id: 's1', minutes: 13 * 60 }, { id: 's2', minutes: 20 * 60 }],
    recordingId: null, goalId: null, since: '2026-12-01', countsFrom: '2026-12-01', pausedAt: null, cameTrueAt: null, ...p,
  } as never);
const put = (...items: Manifestation[]) => useManifest.setState({ ...empty(), items });
const pushed = () => (router.router.push as jest.Mock);

beforeEach(() => {
  useTestClock(NOW);
  useManifest.setState(empty());
  params({});
  pushed().mockClear();
});

describe('Manifest', () => {
  it('GROW-Manifest-01 a fresh install invites the first manifestation and has no sample data', async () => {
    await renderScreen(<Manifest />);
    expect(screen.getByText('Write the first one')).toBeTruthy();
    expect(screen.getByText('New manifestation')).toBeTruthy();
    expect(screen.getByText('No pictures')).toBeTruthy();
  });

  it('Manifest: the next pending session is the call to action and opens with ids', async () => {
    put(item());
    await renderScreen(<Manifest />);
    await fireEvent.press(screen.getByText('Start 1 pm session now'));
    expect(pushed()).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ id: 'm1', slotId: 's1' }) }));
  });

  it('GROW-Manifest-07 GROW-Manifest-08 Delete asks first, then removes with an Undo that brings it back', async () => {
    put(item());
    await renderScreen(<><Manifest /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Options for Calm'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete this manifestation?')).toBeTruthy();
    expect(useManifest.getState().items[0].deletedAt).toBeNull();
    await fireEvent.press(screen.getByText('Delete', { exact: true }));
    expect(useManifest.getState().items[0].deletedAt).not.toBeNull();
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useManifest.getState().items[0].deletedAt).toBeNull();
  });

  it('GROW-Manifest-09 Pause keeps history and shows Paused', async () => {
    put(item());
    await renderScreen(<Manifest />);
    await fireEvent.press(screen.getByLabelText('Options for Calm'));
    await fireEvent.press(screen.getByText('Pause'));
    expect(useManifest.getState().items[0].pausedAt).not.toBeNull();
    expect(screen.getByText('Paused')).toBeTruthy();
  });
});

describe('ManifestPing', () => {
  it('GROW-ManifestPing-01 shows the session from the params and opens it with the same ids', async () => {
    put(item());
    params({ id: 'm1', slotId: 's2', time: String(20 * 60) });
    await renderScreen(<ManifestPing />);
    expect(screen.getByText('Manifest time. 2 of 2 today')).toBeTruthy();
    await fireEvent.press(screen.getByText('Open session'));
    expect(pushed()).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ id: 'm1', slotId: 's2' }) }));
  });

  it('GROW-ManifestPing-02 with nothing pending it says All done today and links to Manifest', async () => {
    useManifest.setState({ ...empty() });
    await renderScreen(<ManifestPing />);
    expect(screen.getByText('All done today')).toBeTruthy();
    expect(screen.queryByText(/Finish this one/)).toBeNull();
    expect(screen.getByText('Open Manifest')).toBeTruthy();
  });

  it('GROW-ManifestPing-05 a deleted item says That one is gone and offers Back', async () => {
    params({ id: 'ghost' });
    await renderScreen(<><ManifestPing /><ToastHost /></>);
    expect(screen.getAllByText('That one is gone').length).toBeGreaterThan(0);
    expect(screen.getByText('Back')).toBeTruthy();
  });
});

describe('ManifestSession', () => {
  it('GROW-ManifestSession-04 GROW-ManifestSession-11 Done stays off until the text is read, then marks the slot done once', async () => {
    put(item());
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    expect(screen.getByLabelText('Read it to finish')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('I read it'));
    await fireEvent.press(screen.getByLabelText(/^Mark 1:00 pm done$/));
    await fireEvent.press(screen.getByLabelText(/^Done\. /));
    expect(useManifest.getState().marks.filter((m) => m.done)).toHaveLength(1);
  });

  it('GROW-ManifestSession-05 Undo takes the mark back and unlights the day this session lit', async () => {
    put(item({ slots: [{ id: 's1', minutes: 13 * 60 }] }));
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<><ManifestSession /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('I read it'));
    await fireEvent.press(screen.getByLabelText(/^Mark 1:00 pm done$/));
    expect(useManifest.getState().lit).toEqual(['2026-12-10']);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useManifest.getState().marks.filter((m) => m.done)).toHaveLength(0);
    expect(useManifest.getState().lit).toEqual([]);
  });

  it('GROW-ManifestSession-15 the last pending session lights the flame and shows the streak', async () => {
    put(item({ slots: [{ id: 's1', minutes: 13 * 60 }] }));
    useManifest.setState({ lit: ['2026-12-09'] });
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    await fireEvent.press(screen.getByLabelText('I read it'));
    await fireEvent.press(screen.getByLabelText(/^Mark 1:00 pm done$/));
    expect(screen.getByLabelText('Done. Flame lit. 2 days')).toBeTruthy();
    expect(useManifest.getState().lit).toEqual(['2026-12-09', '2026-12-10']);
  });

  it('GROW-ManifestSession-08 a Listen session whose recording is gone says so and keeps Done off', async () => {
    const at = Date.now();
    put(item({ mode: 'Listen', recordingId: 'r1' }));
    useManifest.setState({ recordings: [{ id: 'r1', manifestationId: 'm1', media: null, legacyUri: null, missing: true, secs: 30, source: 'recorded', label: 'Your voice', createdAt: at, updatedAt: at, deletedAt: null }] });
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    expect(screen.getAllByText('Recording missing')).toHaveLength(2);
    expect(screen.getByText('Record again')).toBeTruthy();
    expect(screen.queryByLabelText('Play recording')).toBeNull();
    expect(screen.getByRole('button', { name: 'Recording missing' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('GROW-ManifestSession-09 a stale slot says the time changed and shows the next one', async () => {
    put(item());
    params({ id: 'm1', slotId: 'gone' });
    await renderScreen(<ManifestSession />);
    expect(screen.getByText('That time was changed. Showing the next one')).toBeTruthy();
    expect(screen.getByLabelText(/^Read it to finish$/)).toBeTruthy();
  });

  it('GROW-ManifestSession-10 opened at 23:58 and finished at 00:03 marks the day it opened on', async () => {
    useTestClock('2026-12-10T23:58');
    put(item({ slots: [{ id: 's1', minutes: 23 * 60 + 30 }] }));
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    useTestClock('2026-12-11T00:03');
    await fireEvent.press(screen.getByLabelText('I read it'));
    await fireEvent.press(screen.getByLabelText(/^Mark .* done$/));
    expect(useManifest.getState().marks.map((m) => [m.day, m.done])).toEqual([['2026-12-10', true]]);
  });

  it('ManifestSession: an id that no longer exists says so and offers Back', async () => {
    params({ id: 'ghost' });
    await renderScreen(<ManifestSession />);
    expect(screen.getByText('That one is gone')).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
  });
});

describe('ManifestAdd', () => {
  it('GROW-ManifestAdd-02 saving with no text says what is missing', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Write what you are manifesting.')).toBeTruthy();
    expect(useManifest.getState().items).toHaveLength(0);
  });

  it('GROW-ManifestAdd-29 Save with no text buzzes once, saves nothing and shows a red line that clears when fixed', async () => {
    await renderScreen(<ManifestAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useManifest.getState().items).toHaveLength(0);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Write what you are manifesting.').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    expect(screen.queryByText('Write what you are manifesting.')).toBeNull();
  });

  it('GROW-ManifestAdd-03 Listen needs a recording', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    await fireEvent.press(screen.getByText('Listen'));
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Listen needs a recording. Record one or pick a file.')).toBeTruthy();
  });

  it('GROW-ManifestAdd-25 a valid Read manifestation is saved with its time and the count in the field', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    expect(screen.queryByText('9/280')).toBeNull();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().items).toHaveLength(1));
    const m = useManifest.getState().items[0];
    expect(m.text).toBe('I am calm');
    expect(m.slots).toHaveLength(1);
  });

  it('LIMIT-01 2,000 typed characters in the statement are saved whole', async () => {
    await renderScreen(<ManifestAdd />);
    const long = 'a'.repeat(2000);
    await fireEvent.changeText(screen.getByLabelText('I am'), long);
    expect(screen.getByLabelText('I am').props.value).toHaveLength(2000);
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().items).toHaveLength(1));
    const m = useManifest.getState().items[0];
    expect(m.text).toBe(`I am ${long}`);
    expect(m.text.length - 'I am '.length).toBe(2000);
    expect(m.title.length).toBe(2000);
  });

  it('ManifestAdd: a missing id on edit says it is gone', async () => {
    params({ id: 'ghost' });
    await renderScreen(<ManifestAdd />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });

  it('GROW-ManifestAdd-04 a time can be removed and at least one must stay', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'x');
    await fireEvent.press(screen.getAllByText('Remove')[0]);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Add at least one time.')).toBeTruthy();
    await act(async () => undefined);
  });

  it('GROW-ManifestAdd-06 a time row opens the time picker and the pick updates the row, with no steppers', async () => {
    await renderScreen(<ManifestAdd />);
    expect(screen.queryByText('+15')).toBeNull();
    queuePicked(wallDate(2026, 12, 10, 13 * 60 + 15));
    await fireEvent.press(screen.getByLabelText(/^Time 1/));
    expect(screen.getByText('1:15 pm')).toBeTruthy();
  });

  it('GROW-ManifestAdd-05 a duplicate time is refused with its message and no row changes', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByText('Add a time'));
    const first = screen.getAllByLabelText(/^Time 1/)[0];
    queuePicked(wallDate(2026, 12, 10, 18 * 60 + 30));
    await fireEvent.press(first);
    queuePicked(wallDate(2026, 12, 10, 18 * 60 + 30));
    await fireEvent.press(screen.getAllByLabelText(/^Time 2/)[0]);
    expect(screen.getByText('You already have 6:30 pm')).toBeTruthy();
    expect(screen.getAllByText('6:30 pm')).toHaveLength(1);
  });

  it('GROW-ManifestAdd-19 moving the time of a session done today keeps it done (slot id stays)', async () => {
    put(item());
    useManifest.getState().complete('2026-12-10', 'm1', 's1');
    params({ id: 'm1' });
    await renderScreen(<ManifestAdd />);
    queuePicked(wallDate(2026, 12, 10, 13 * 60 + 30));
    await fireEvent.press(screen.getAllByLabelText(/^Time 1/)[0]);
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().items[0].slots.find((x) => x.id === 's1')?.minutes).toBe(13 * 60 + 30));
    expect(useManifest.getState().marks.find((m) => m.slotId === 's1')?.done).toBe(true);
  });

  it('GROW-ManifestAdd-15 Back with edits asks to discard and Keep editing keeps the text', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    await fireEvent.press(screen.getByLabelText(/^(Back|Cancel)/));
    expect(screen.getByText('Discard this manifestation?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(screen.getByDisplayValue(/calm/)).toBeTruthy();
    expect(useManifest.getState().items).toHaveLength(0);
  });
});
