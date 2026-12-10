import { File, Paths } from 'expo-file-system';
import { deepEqual } from '@/lib/deep';
import { importUri, mediaExists, sweepMedia, type MediaRef } from '@/lib/media';
import { nextOccurrence } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { files } from '../../../../test/mocks';
import { useTestClock } from '../../../../test/clock';
import { adoptManifestMedia } from '../legacy';
import { toV2 as migrate, v1Seed } from '../migrate';
import { planManifest } from '../planners';
import { empty, seed, useManifest } from '../store';
import '../selectors';

const DAY = '2026-12-10';
const slot = (id: string, minutes: number) => ({ id, minutes });
const ctx = { now: Date.UTC(2026, 11, 10, 9), dropSeed: <T,>(l: T[], s: T[]) => l.filter((r) => !s.some((x) => deepEqual(x, r))) };
const toV2 = migrate(seed, empty);

function addItem(id: string, slots: { id: string; minutes: number }[], over = {}) {
  const at = Date.now();
  useManifest.getState().upsertItem({
    id, title: id, titleLocked: false, text: `I am ${id}`, mode: 'Read', slots, recordingId: null, goalId: null, since: '2026-01-01', countsFrom: '2026-01-01',
    pausedAt: null, cameTrueAt: null, createdAt: at, updatedAt: at, deletedAt: null, ...over,
  });
}

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${DAY}T07:00`);
});

describe('manifest store', () => {
  it('GROW-Manifest-01 a fresh store has no manifestations, no flame and no sample names', () => {
    const s = useManifest.getState();
    expect([s.items, s.recordings, s.pictures, s.marks, s.cameTrue, s.lit]).toEqual([[], [], [], [], [], []]);
    expect(stat('manifest.streak')).toBeNull();
    expect(stat('manifest.count')).toBeNull();
  });

  it('GROW-Manifest-22 finishing the only session lights the day and makes the streak 1', () => {
    addItem('calm', [slot('s1', 7 * 60)]);
    const m = useManifest.getState();
    expect(m.complete(DAY, 'calm', 's1')).toBe(true);
    expect(useManifest.getState().lit).toEqual([DAY]);
    expect(stat('manifest.streak')).toBe(1);
  });

  it('GROW-ManifestSession-11 two quick taps on Done give one mark and one lit day', () => {
    addItem('calm', [slot('s1', 7 * 60)]);
    const m = useManifest.getState();
    expect(m.complete(DAY, 'calm', 's1')).toBe(true);
    expect(useManifest.getState().complete(DAY, 'calm', 's1')).toBe(false);
    expect(useManifest.getState().marks).toHaveLength(1);
  });

  it('GROW-ManifestSession-05 undo clears the mark and removes the lit day this session lit', () => {
    addItem('calm', [slot('s1', 7 * 60)]);
    useManifest.getState().complete(DAY, 'calm', 's1');
    useManifest.getState().undoComplete(DAY, 's1');
    const s = useManifest.getState();
    expect(s.marks[0].done).toBe(false);
    expect(s.lit).toEqual([]);
  });

  it('GROW-Manifest-21 completing a session drops manifest.leftToday by one', () => {
    addItem('a', [slot('s1', 360), slot('s2', 720)]);
    expect(stat('manifest.leftToday')).toBe(2);
    useManifest.getState().complete(DAY, 'a', 's1');
    expect(stat('manifest.leftToday')).toBe(1);
    expect(stat('manifest.doneToday')).toBe(1);
  });

  it('GROW-Manifest-07 delete soft deletes the item, undo restores it, finalize drops it and unlinks pictures', () => {
    addItem('a', [slot('s1', 360)]);
    useManifest.getState().removeItem('a');
    expect(useManifest.getState().items[0].deletedAt).not.toBeNull();
    expect(stat('manifest.count')).toBeNull();
    useManifest.getState().restoreItem('a');
    expect(stat('manifest.count')).toBe(1);
    useManifest.getState().removeItem('a');
    useManifest.getState().finalizeItem('a');
    expect(useManifest.getState().items).toEqual([]);
  });

  it('GROW-Manifest-10 it came true moves the item out of the list and records the days, undo returns it', () => {
    addItem('a', [slot('s1', 360)], { since: '2026-11-10' });
    const id = useManifest.getState().markCameTrue('a', DAY, 'finally')!;
    const s = useManifest.getState();
    expect(s.items[0].cameTrueAt).toBe(DAY);
    expect(s.cameTrue[0]).toMatchObject({ day: DAY, startedOn: '2026-11-10', note: 'finally' });
    expect(stat('manifest.count')).toBeNull();
    useManifest.getState().undoCameTrue(id);
    expect(useManifest.getState().items[0].cameTrueAt).toBeNull();
    expect(useManifest.getState().cameTrue).toEqual([]);
  });

  it('GROW-Manifest-09 pause removes the item from today and resume returns it', () => {
    addItem('a', [slot('s1', 360)]);
    useManifest.getState().setPaused('a', true);
    expect(stat('manifest.leftToday')).toBeNull();
    useManifest.getState().setPaused('a', false);
    expect(stat('manifest.leftToday')).toBe(1);
  });

  it('GROW-VisionBoard-15 removing a manifestation clears its picture links and keeps the pictures', () => {
    addItem('a', [slot('s1', 360)]);
    useManifest.getState().addPictures([{
      id: 'p', title: 'T', area: 'Body', media: null, legacyUri: null, missing: false, art: null, bg: '#fff', width: 1, height: 1, manifestationIds: ['a'], sort: 0,
      createdAt: 1, updatedAt: 1, deletedAt: null,
    }]);
    useManifest.getState().finalizeItem('a');
    expect(useManifest.getState().pictures[0].manifestationIds).toEqual([]);
    expect(stat('manifest.pictureCount')).toBe(1);
  });

  it('GROW-Manifest-14 the demo seed is the artboard sample: 12 lit days and one session to go', () => {
    registry.get('manifest')?.applySeed(Date.now());
    expect(stat('manifest.streak')).toBe(12);
    expect(stat('manifest.leftToday')).toBe(1);
    expect(stat('manifest.pictureCount')).toBe(6);
  });
});

describe('manifest planner', () => {
  const at = () => Date.now();

  it('GROW-Manifest-12 two manifestations at 6:30 am make one ping with the first pending id', () => {
    addItem('a', [slot('a1', 390)], { createdAt: 1 });
    addItem('b', [slot('b1', 390), slot('b2', 1320)], { createdAt: 2 });
    const reqs = planManifest(useManifest.getState(), at());
    expect(reqs).toHaveLength(2);
    const morning = reqs.find((r) => r.when.type === 'daily' && r.when.min === 390)!;
    expect(morning.title).toBe('Manifest time. 2 sessions');
    expect(morning.params).toMatchObject({ id: 'a', slotId: 'a1' });
    expect(morning.to).toBe('ManifestSession');
  });

  it('GROW-Manifest-13 a session done at 9:55 pm skips today at 10 pm and keeps tomorrow', () => {
    useTestClock(`${DAY}T21:55`);
    addItem('a', [slot('a1', 1320)]);
    useManifest.getState().complete(DAY, 'a', 'a1');
    const [req] = planManifest(useManifest.getState(), Date.now());
    expect(req.skip).toEqual([DAY]);
    const next = nextOccurrence(req, Date.now())!;
    expect(next.at).toBeGreaterThan(atMin('2026-12-10', 1320));
    expect(next.at).toBe(atMin('2026-12-11', 1320));
  });

  it('GROW-Manifest-13 before it is done the 10 pm ping rings today', () => {
    useTestClock(`${DAY}T21:00`);
    addItem('a', [slot('a1', 1320)]);
    const [req] = planManifest(useManifest.getState(), Date.now());
    expect(req.skip).toBeUndefined();
    expect(nextOccurrence(req, Date.now())!.at).toBe(atMin(DAY, 1320));
  });

  it('GROW-Manifest-09 paused, deleted and came-true items make no pings', () => {
    addItem('a', [slot('a1', 390)], { pausedAt: 5 });
    addItem('b', [slot('b1', 390)], { deletedAt: 5 });
    addItem('c', [slot('c1', 390)], { cameTrueAt: DAY });
    expect(planManifest(useManifest.getState(), Date.now())).toEqual([]);
  });

  it('GROW-Manifest-17 a 2:30 am ping that does not exist rings after the gap and keeps its slot id', () => {
    const tz = 'America/New_York';
    useTestClock('2027-03-13T12:00', tz);
    addItem('a', [slot('a1', 150)]);
    const [req] = planManifest(useManifest.getState(), Date.now());
    const next = nextOccurrence(req, Date.now(), tz)!;
    expect(next.at).toBeGreaterThanOrEqual(atMin('2027-03-14', 180, tz));
    expect(req.params?.slotId).toBe('a1');
  });
});

describe('manifest migration', () => {
  const v1Real = () => ({
    items: [
      { id: 'mine', title: 'Sleep eight hours', text: 'I am rested.', mode: 'Both', times: ['9:30 pm', '6:30 am'], recording: { uri: 'file:///cache/my-voice-2026-11-02.m4a', name: 'my-voice-2026-11-02.m4a', secs: 40 }, since: '2026-11-02', notifs: ['n1'], scheduled: true },
    ],
    pictures: [{ id: 'pp', title: 'Beach', area: 'Travel', uri: 'file:///cache/ImagePicker/a.jpg', bg: '#fff', tall: true, for: ['mine'] }],
    cameTrue: [],
    marks: { '2026-12-09': { 'mine@9:30 pm': { read: true, heard: true, done: true } } },
    lit: ['2026-12-08', '2026-12-09'],
  });

  it('GROW-Manifest-25 times become slots, marks re-key by slot id and notification fields go', () => {
    const out = toV2(v1Real() as never, ctx as never) as unknown as ReturnType<typeof empty>;
    const m = out.items[0];
    expect(m.slots.map((s) => s.minutes).sort((a, b) => a - b)).toEqual([390, 1290]);
    expect(m).not.toHaveProperty('notifs');
    expect(m.countsFrom).toBe('2026-11-02');
    const slotId = m.slots.find((s) => s.minutes === 1290)!.id;
    expect(out.marks[0]).toMatchObject({ id: `2026-12-09:${slotId}`, slotId, day: '2026-12-09', done: true, manifestationId: 'mine' });
    expect(out.lit).toEqual(['2026-12-08', '2026-12-09']);
  });

  it('GROW-Manifest-25 the untouched v1 seed is dropped, with its streak, marks and wins', () => {
    const out = toV2(v1Seed(Date.UTC(2026, 10, 1)) as never, ctx as never) as unknown as ReturnType<typeof empty>;
    expect(out).toEqual(empty());
  });

  it('GROW-Manifest-25 a seeded item the user edited is kept, the rest of the seed goes, sample lit days too', () => {
    const v1 = v1Seed(Date.UTC(2026, 10, 1));
    v1.items[1] = { ...v1.items[1], times: ['7:00 am'] };
    const out = toV2(v1 as never, ctx as never) as unknown as ReturnType<typeof empty>;
    expect(out.items.map((i) => i.id)).toEqual(['home']);
    expect(out.lit).toEqual([]);
  });

  it('GROW-Manifest-24 the user lit days after install are kept, the 12 sample days before it go', () => {
    const v1 = v1Seed(Date.UTC(2026, 10, 1)); // installed 1 Nov
    const mine = { id: 'mine', title: 'Calm', text: 'I am calm.', mode: 'Read', times: ['7:00 am'], recording: null, since: '2026-11-01', notifs: [], scheduled: false };
    const saved = {
      ...v1,
      items: [mine],
      marks: { ...v1.marks, '2026-11-03': { 'mine@7:00 am': { read: true, heard: false, done: true } } },
      lit: [...v1.lit, '2026-11-02', '2026-11-03'],
    };
    const out = toV2(saved as never, ctx as never) as unknown as ReturnType<typeof empty>;
    expect(out.lit).toEqual(['2026-11-02', '2026-11-03']);
  });

  it('FOUND-Store-08 a v1 recording with no file creates no recording record', () => {
    const v1 = v1Real();
    v1.items[0].recording = { uri: null as never, name: 'x.m4a', secs: 72 };
    const out = toV2(v1 as never, ctx as never) as unknown as ReturnType<typeof empty>;
    expect(out.recordings).toEqual([]);
    expect(out.items[0].recordingId).toBeNull();
    expect(out.items[0].id).toBe('mine');
  });

  it('FOUND-Store-08 a v1 store with only user pictures (the sample items gone) still converts them', () => {
    const out = toV2({ pictures: v1Real().pictures, marks: {}, lit: [] } as never, ctx as never) as unknown as ReturnType<typeof empty>;
    expect(out.items).toEqual([]);
    expect(out.pictures[0]).toMatchObject({ id: 'pp', legacyUri: 'file:///cache/ImagePicker/a.jpg', manifestationIds: [], height: 400, deletedAt: null });
  });

  it('GROW-Media-06 a recording and a picture keep their old absolute path for the launch move', () => {
    const out = toV2(v1Real() as never, ctx as never) as unknown as ReturnType<typeof empty>;
    expect(out.recordings[0]).toMatchObject({ legacyUri: 'file:///cache/my-voice-2026-11-02.m4a', media: null, label: 'Your voice', source: 'recorded' });
    expect(out.pictures[0]).toMatchObject({ legacyUri: 'file:///cache/ImagePicker/a.jpg', manifestationIds: ['mine'] });
  });
});

describe('manifest media from the cache', () => {
  const cacheFile = (name: string, bytes = 2000) => {
    const f = new File(Paths.cache, name);
    f.create({ intermediates: true });
    f.write(new Uint8Array(bytes));
    return f.uri;
  };
  const rec = (uri: string) => ({
    id: 'r1', manifestationId: null, media: null, legacyUri: uri, missing: false, secs: 40, source: 'recorded' as const, label: 'Your voice',
    createdAt: 1, updatedAt: 1, deletedAt: null,
  });
  const docFiles = () => Object.keys(files()).filter((k) => k.includes('/files/media/'));

  it('GROW-Media-06 a recording still in the cache is moved to media/manifest and its path is relative', async () => {
    useManifest.getState().upsertRecording(rec(cacheFile('my-voice.m4a')));
    const res = await adoptManifestMedia();
    const r = useManifest.getState().recordings[0];
    expect(res.moved).toBe(1);
    expect(r.legacyUri).toBeNull();
    expect(r.media?.path).toMatch(/^media\/manifest\/.+\.m4a$/);
    expect(r.media?.path).not.toMatch(/cache|file:/);
    expect(docFiles()).toHaveLength(1);
  });

  it('GROW-Media-02 after the cache is wiped the file still exists', async () => {
    useManifest.getState().upsertRecording(rec(cacheFile('my-voice.m4a')));
    await adoptManifestMedia();
    const ref = useManifest.getState().recordings[0].media as MediaRef;
    Object.keys(files()).filter((k) => k.includes('/cache/')).forEach((k) => new File(k).delete());
    expect(await mediaExists(ref)).toBe(true);
  });

  it('GROW-Media-07 a recording whose cache file is gone drops the path and is flagged missing', async () => {
    useManifest.getState().upsertRecording(rec('file:///data/user/0/lokin/cache/gone.m4a'));
    const res = await adoptManifestMedia();
    const r = useManifest.getState().recordings[0];
    expect(res.missing).toBe(1);
    expect(r).toMatchObject({ legacyUri: null, media: null, missing: true });
  });

  it('GROW-VisionBoard-04 a moved picture keeps a relative path, its size and no cache string', async () => {
    const at = Date.now();
    useManifest.getState().addPictures([{
      id: 'p', title: 'T', area: 'Body', media: null, legacyUri: cacheFile('IMG.jpg', 5000), missing: false, art: null, bg: '#fff', width: 300, height: 300,
      manifestationIds: [], sort: 0, createdAt: at, updatedAt: at, deletedAt: null,
    }]);
    await adoptManifestMedia();
    const p = useManifest.getState().pictures[0];
    expect(p.media?.path).toMatch(/^media\/vision\/.+\.jpg$/);
    expect(JSON.stringify(useManifest.getState())).not.toContain('cache');
    expect(p.width).toBe(1024);
  });

  it('GROW-VisionBoard-24 the launch sweep deletes a file no record uses and keeps the ones that are used', async () => {
    useManifest.getState().upsertRecording(rec(cacheFile('keep.m4a')));
    await adoptManifestMedia();
    const kept = useManifest.getState().recordings[0].media as MediaRef;
    const orphan = await importUri(cacheFile('orphan.m4a'), { feature: 'manifest', kind: 'audio' });
    expect(orphan.ok).toBe(true);
    await sweepMedia(Date.now());
    expect(await mediaExists(kept)).toBe(true);
    expect(orphan.ok && (await mediaExists(orphan.value))).toBe(false);
  });
});
