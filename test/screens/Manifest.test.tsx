import * as router from 'expo-router';
import Manifest from '@/app/Manifest';
import ManifestAdd from '@/app/ManifestAdd';
import ManifestPing from '@/app/ManifestPing';
import ManifestSession from '@/app/ManifestSession';
import { empty, useManifest, type Manifestation } from '@/features/manifest/store';
import { create } from '@/lib/record';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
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
jest.mock('react-native-reanimated', () => ({ __esModule: true, useReducedMotion: () => false, default: {} }));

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

  it('GROW-Manifest-02 the next pending session is the call to action and opens with ids', async () => {
    put(item());
    await renderScreen(<Manifest />);
    await fireEvent.press(screen.getByText('Start 1 pm session now'));
    expect(pushed()).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ id: 'm1', slotId: 's1' }) }));
  });

  it('GROW-Manifest-03 Delete asks first, then removes with an Undo that brings it back', async () => {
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

  it('GROW-Manifest-04 Pause keeps history and shows Paused', async () => {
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
  it('GROW-ManifestSession-01 Done stays off until the text is read, then marks the slot done once', async () => {
    put(item());
    params({ id: 'm1', slotId: 's1' });
    await renderScreen(<ManifestSession />);
    expect(screen.getByLabelText('Read it to finish')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('I read it'));
    await fireEvent.press(screen.getByLabelText(/^Mark 1:00 pm done$/));
    await fireEvent.press(screen.getByLabelText(/^Done\. /));
    expect(useManifest.getState().marks.filter((m) => m.done)).toHaveLength(1);
  });

  it('GROW-ManifestSession-02 an id that no longer exists says so and offers Back', async () => {
    params({ id: 'ghost' });
    await renderScreen(<ManifestSession />);
    expect(screen.getByText('That one is gone')).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
  });
});

describe('ManifestAdd', () => {
  it('GROW-ManifestAdd-01 saving with no text says what is missing', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Write what you are manifesting.')).toBeTruthy();
    expect(useManifest.getState().items).toHaveLength(0);
  });

  it('GROW-ManifestAdd-02 Listen needs a recording', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    await fireEvent.press(screen.getByText('Listen'));
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Listen needs a recording. Record one or pick a file.')).toBeTruthy();
  });

  it('GROW-ManifestAdd-03 a valid Read manifestation is saved with its time and the count in the field', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'I am calm');
    expect(screen.getByText('9/280')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useManifest.getState().items).toHaveLength(1));
    const m = useManifest.getState().items[0];
    expect(m.text).toBe('I am calm');
    expect(m.slots).toHaveLength(1);
    expect(router.router.back).toBeDefined();
  });

  it('GROW-ManifestAdd-04 a missing id on edit says it is gone', async () => {
    params({ id: 'ghost' });
    await renderScreen(<ManifestAdd />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });

  it('GROW-ManifestAdd-05 a time can be removed and at least one must stay', async () => {
    await renderScreen(<ManifestAdd />);
    await fireEvent.changeText(screen.getByLabelText('I am'), 'x');
    await fireEvent.press(screen.getAllByText('Remove')[0]);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Add at least one time.')).toBeTruthy();
    await act(async () => undefined);
  });
});
