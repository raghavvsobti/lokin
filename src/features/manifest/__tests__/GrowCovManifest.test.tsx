import { File, Paths } from 'expo-file-system';
import { renderHook, act } from '@testing-library/react-native';
import { advance, useTestClock } from '../../../../test/clock';
import { files, setLocale } from '../../../../test/mocks';
import { formatTime } from '@/lib/format';
import { importUri, sweepMedia } from '@/lib/media';
import { reconcile, registerPlanner } from '@/lib/notify';
import { resetPlanners } from '@/lib/notify/engine';
import { registry } from '@/lib/registry';
import { useDayKey } from '@/lib/time';
import { os } from '@/lib/__tests__/notify/helpers/fakeOs';
import { freshNotify } from '@/lib/__tests__/notify/helpers/setup';
import { AudioController, type AudioPort, type Interruption, type RecorderLike } from '@/features/zen/audio';
import { planManifest } from '../planners';
import { empty, useManifest } from '../store';

jest.mock('expo-notifications', () => require('@/lib/__tests__/notify/helpers/fakeOs').notificationsMock);

const slot = (id: string, minutes: number) => ({ id, minutes });
function addItem(id: string, slots: { id: string; minutes: number }[]) {
  const at = Date.now();
  useManifest.getState().upsertItem({
    id, title: id, titleLocked: false, text: `I am ${id}`, mode: 'Read', slots, recordingId: null, goalId: null, since: '2026-01-01', countsFrom: '2026-01-01',
    pausedAt: null, cameTrueAt: null, createdAt: at, updatedAt: at, deletedAt: null,
  });
}

describe('GROW day rollover hook', () => {
  it('GROW-Manifest-15 the day hook returns the new day at midnight so slots recompute', async () => {
    useTestClock('2026-12-10T23:59');
    const { result } = await renderHook(() => useDayKey());
    expect(result.current).toBe('2026-12-10');
    await act(async () => { advance(2 * 60_000); });
    expect(result.current).toBe('2026-12-11');
  });
});

describe('GROW ping clock', () => {
  it('GROW-ManifestPing-04 a 24 hour locale reads 13:05 and a 12 hour locale reads 1:05 pm', () => {
    setLocale({ languageTag: 'en-GB', regionCode: 'GB', uses24hourClock: true });
    expect(formatTime(13 * 60 + 5)).toBe('13:05');
    setLocale({ languageTag: 'en-US', regionCode: 'US', uses24hourClock: false });
    expect(formatTime(13 * 60 + 5)).toBe('1:05 pm');
  });
});

describe('GROW save reconciles pings', () => {
  beforeEach(() => {
    registry.resetAll();
    useManifest.setState(empty());
    freshNotify();
    resetPlanners();
    registerPlanner('manifest', ['manifest'], (snap, at) => planManifest(snap.manifest as never, at));
  });

  it('GROW-ManifestAdd-18 saving schedules one ping per slot and a moved slot replaces its old id', async () => {
    addItem('a', [slot('a1', 390), slot('a2', 1320)]);
    await reconcile();
    expect([...os.scheduled.keys()].sort()).toEqual(['lokin:manifest:m1320:daily', 'lokin:manifest:m390:daily']);
    addItem('a', [slot('a1', 450), slot('a2', 1320)]);
    await reconcile();
    expect([...os.scheduled.keys()].sort()).toEqual(['lokin:manifest:m1320:daily', 'lokin:manifest:m450:daily']);
    expect(os.cancelCalls).toContain('lokin:manifest:m390:daily');
  });
});

describe('GROW recording safety', () => {
  const fakePort = (): { port: AudioPort; emit: (e: Interruption) => void } => {
    const focus = new Set<(e: Interruption) => void>();
    return {
      port: {
        createPlayer: () => ({ play: () => undefined, pause: () => undefined, seekTo: () => undefined, setVolume: () => undefined, setLockScreen: () => undefined, remove: () => undefined, onStatus: () => () => undefined }),
        setMode: async () => undefined, micPermission: async () => 'granted', onInterruption: (cb) => { focus.add(cb); return () => focus.delete(cb); },
      },
      emit: (e) => focus.forEach((fn) => fn(e)),
    };
  };

  it('GROW-ManifestAdd-26 a phone call during recording stops it and hands over the partial file', async () => {
    useTestClock('2026-12-10T12:00');
    const f = fakePort();
    const c = new AudioController(f.port);
    const rec: RecorderLike = { prepareToRecordAsync: async () => undefined, record: () => undefined, stop: async () => undefined, uri: 'file:///cache/rec.m4a' };
    await c.startRecording(rec);
    const got: { uri: string | null; secs: number; partial: boolean }[] = [];
    c.onRecordingInterrupted((r) => got.push(r));
    advance(7000);
    f.emit('transient');
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(c.isRecording).toBe(false);
    expect(got).toEqual([{ uri: 'file:///cache/rec.m4a', secs: 7, partial: true }]);
  });

  it('GROW-ManifestAdd-27 a temp recording left by a killed app is deleted by the next launch sweep', async () => {
    useTestClock('2026-12-10T12:00');
    const src = new File(Paths.cache, 'rec.m4a');
    src.create({ intermediates: true });
    src.write(new Uint8Array(40));
    const r = await importUri(src.uri, { feature: 'manifest', kind: 'audio', draftId: 'manifest-killed' });
    if (!r.ok) throw new Error(r.reason);
    const here = () => Object.keys(files()).some((k) => k.endsWith(r.value.path));
    expect(here()).toBe(true);
    advance(25 * 3_600_000);
    jest.spyOn(registry, 'list').mockReturnValue([{ mediaRefs: () => [], hydrated: () => true, health: () => 'ok' } as never]);
    await sweepMedia(Date.now());
    expect(here()).toBe(false);
  });
});
