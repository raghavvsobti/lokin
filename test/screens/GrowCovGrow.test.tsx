import { File, Paths } from 'expo-file-system';
import * as router from 'expo-router';
import { PixelRatio } from 'react-native';
import Brain from '@/app/brain';
import Grow from '@/app/Grow';
import Manifest from '@/app/Manifest';
import ManifestPing from '@/app/ManifestPing';
import { empty as growEmpty, useGrow } from '@/features/grow/store';
import { planManifest } from '@/features/manifest/planners';
import { empty, useManifest, type Manifestation, type Recording } from '@/features/manifest/store';
import { importUri, mediaExists, type MediaRef } from '@/lib/media';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { advance, useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, waitFor, within } from '../render';

jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const NOW = '2026-12-10T12:00';
const item = (p: Partial<Manifestation> = {}): Manifestation =>
  create<Manifestation>({
    id: 'm1', title: 'Calm', titleLocked: false, text: 'I am calm', mode: 'Read', slots: [{ id: 's1', minutes: 13 * 60 }, { id: 's2', minutes: 20 * 60 }],
    recordingId: null, goalId: null, since: '2026-12-01', countsFrom: '2026-12-01', pausedAt: null, cameTrueAt: null, ...p,
  } as never);
const put = (...items: Manifestation[]) => useManifest.setState({ ...empty(), items });
const rings = () => planManifest(useManifest.getState(), Date.now());

beforeEach(() => {
  useTestClock(NOW);
  useGrow.setState(growEmpty());
  useManifest.setState(empty());
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({});
  (router.router.push as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe('Grow (coverage)', () => {
  it('GROW-Grow-02 a fresh install shows the learn empty state with Add a topic and no hero', async () => {
    await renderScreen(<Grow />);
    expect(screen.getByText('Nothing to learn yet. Add a question you are curious about.')).toBeTruthy();
    expect(screen.getByText('Add a topic')).toBeTruthy();
    expect(screen.queryByText('Say it')).toBeNull();
    expect(screen.queryByText(/^Next up/)).toBeNull();
    expect(screen.queryByText('Manifestation')).toBeNull();
  });

  it('GROW-Grow-09 Say it opens the session with its id and time and writes no said field', async () => {
    put(item());
    await renderScreen(<Grow />);
    const before = JSON.stringify(useGrow.getState());
    await fireEvent.press(screen.getByText('Say it'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ id: 'm1', time: String(13 * 60) }) }));
    expect(JSON.stringify(useGrow.getState())).toBe(before);
    expect(JSON.stringify(useGrow.getState())).not.toContain('saidOn');
  });

  it('GROW-Grow-17 a skill row reads its name, hours, percent and how to log', async () => {
    const id = useGrow.getState().addSkill('Guitar', 20);
    useGrow.getState().logPractice(id, 12 * 60);
    await renderScreen(<Grow />);
    const row = screen.getByRole('button', { name: /^Log practice for Guitar/ });
    expect(row.props.accessibilityLabel).toBe('Log practice for Guitar, 12 of 20 hours, 60 percent');
    expect(row.props.accessibilityHint).toBe('Double tap to log practice');
  });
});

describe('Brain level up row (coverage)', () => {
  it('GROW-Grow-16 the Level up row reads No skills, then 1 skill after one is added', async () => {
    await registry.whenHydrated();
    await renderScreen(<Brain />);
    expect(screen.getByText('No skills')).toBeTruthy();
    expect(screen.queryByText('0 skills')).toBeNull();
    await act(async () => { useGrow.getState().addSkill('Guitar', 20); });
    expect(screen.getByText('1 skill')).toBeTruthy();
  });
});

describe('Manifest (coverage)', () => {
  it('GROW-Manifest-08 Undo after a delete brings the item and its pings back', async () => {
    put(item());
    await renderScreen(<><Manifest /><ToastHost /></>);
    expect(rings()).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText('Options for Calm'));
    await fireEvent.press(screen.getByText('Delete'));
    await fireEvent.press(screen.getByText('Delete', { exact: true }));
    expect(rings()).toHaveLength(0);
    await fireEvent.press(await screen.findByText('Undo'));
    expect(useManifest.getState().items[0].deletedAt).toBeNull();
    expect(rings()).toHaveLength(2);
    expect(screen.getByLabelText(/^Options for Calm/)).toBeTruthy();
  });

  it('GROW-Manifest-11 Undo, still manifesting on a came-true row returns the item and its pings', async () => {
    put(item());
    useManifest.getState().markCameTrue('m1', '2026-12-09', '');
    expect(rings()).toHaveLength(0);
    await renderScreen(<Manifest />);
    expect(screen.queryByLabelText('Options for Calm')).toBeNull();
    await fireEvent.press(screen.getByText('Calm'));
    await fireEvent.press(screen.getByText('Undo, still manifesting'));
    expect(useManifest.getState().items[0].cameTrueAt).toBeNull();
    expect(useManifest.getState().cameTrue).toHaveLength(0);
    expect(screen.getByLabelText('Options for Calm')).toBeTruthy();
    expect(rings()).toHaveLength(2);
  });

  it('GROW-Manifest-18 four session tiles wrap at a larger font and no text is cut off', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.3);
    put(item({ slots: [{ id: 'a', minutes: 6 * 60 + 30 }, { id: 'b', minutes: 13 * 60 }, { id: 'c', minutes: 18 * 60 }, { id: 'd', minutes: 22 * 60 }] }));
    await renderScreen(<Manifest />);
    const tiles = screen.getAllByLabelText(/, (morning|afternoon|evening|night), to do$/);
    expect(tiles).toHaveLength(4);
    const style = (tiles[0].parent?.props.style ?? {}) as { flexWrap?: string };
    expect(style.flexWrap).toBe('wrap');
    for (const t of tiles) {
      const texts = within(t).getAllByText(/./);
      expect(texts.length).toBeGreaterThan(1);
      expect(texts.every((n) => n.props.numberOfLines === undefined)).toBe(true);
    }
  });

  it('GROW-Manifest-26 while the store is still loading a skeleton shows, not 0 days', async () => {
    jest.spyOn(useManifest.persist, 'hasHydrated').mockReturnValue(false);
    jest.spyOn(useManifest.persist, 'onFinishHydration').mockReturnValue(() => undefined);
    await renderScreen(<Manifest />);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    expect(screen.queryByText('0 days')).toBeNull();
    expect(screen.queryByText('Write the first one')).toBeNull();
  });
});

describe('Manifest delete frees the recording file (coverage)', () => {
  async function withRecording(): Promise<MediaRef> {
    const f = new File(Paths.cache, 'rec.m4a');
    f.create({ intermediates: true });
    f.write(new Uint8Array(40));
    const r = await importUri(f.uri, { feature: 'manifest', kind: 'audio' });
    if (!r.ok) throw new Error(r.reason);
    const at = Date.now();
    const rec: Recording = { id: 'r1', manifestationId: 'm1', media: r.value, legacyUri: null, missing: false, secs: 40, source: 'recorded', label: 'Your voice', createdAt: at, updatedAt: at, deletedAt: null };
    useManifest.setState({ ...empty(), items: [item({ mode: 'Both', recordingId: 'r1' })], recordings: [rec] });
    return r.value;
  }
  const del = async () => {
    await fireEvent.press(screen.getByLabelText('Options for Calm'));
    await fireEvent.press(screen.getByText('Delete'));
    await fireEvent.press(screen.getByText('Delete', { exact: true }));
  };

  it('GROW-Media-04 the recording file stays during the undo window and is deleted after it', async () => {
    const ref = await withRecording();
    await renderScreen(<><Manifest /><ToastHost /></>);
    await del();
    expect(await mediaExists(ref)).toBe(true);
    await act(async () => { advance(9_000); });
    expect(await mediaExists(ref)).toBe(true);
    await act(async () => { advance(1_500); });
    await waitFor(async () => expect(await mediaExists(ref)).toBe(false));
    expect(useManifest.getState().items).toHaveLength(0);
    expect(useManifest.getState().recordings).toHaveLength(0);
  });

  it('GROW-Media-11 undoing the delete keeps the recording file and it stays attached', async () => {
    const ref = await withRecording();
    await renderScreen(<><Manifest /><ToastHost /></>);
    await del();
    await fireEvent.press(await screen.findByText('Undo'));
    await act(async () => { advance(15_000); });
    expect(await mediaExists(ref)).toBe(true);
    expect(useManifest.getState().recordings[0].manifestationId).toBe('m1');
    expect(useManifest.getState().items[0].recordingId).toBe('r1');
  });
});

describe('ManifestPing timer (coverage)', () => {
  it('GROW-ManifestPing-07 the clock timer stops when the route unmounts', async () => {
    put(item());
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'm1', slotId: 's1' });
    const started: { id: unknown; ms: number }[] = [];
    const cleared: unknown[] = [];
    const realSet = globalThis.setInterval;
    const realClear = globalThis.clearInterval;
    jest.spyOn(globalThis, 'setInterval').mockImplementation(((fn: () => void, ms: number) => {
      const id = realSet(fn, ms);
      started.push({ id, ms });
      return id;
    }) as never);
    jest.spyOn(globalThis, 'clearInterval').mockImplementation(((id: never) => { cleared.push(id); realClear(id); }) as never);
    const view = await renderScreen(<ManifestPing />);
    const clock = started.filter((t) => t.ms === 15000);
    expect(clock).toHaveLength(1);
    expect(cleared).not.toContain(clock[0].id);
    await view.unmount();
    expect(cleared).toContain(clock[0].id);
  });
});
