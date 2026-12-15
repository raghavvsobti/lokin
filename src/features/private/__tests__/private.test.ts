import { SUGGESTIONS } from '../icons';
import fs from 'node:fs';
import path from 'node:path';
import { Platform } from 'react-native';

import '@/features';
import { featureOf, shortcuts, tipFor, visible } from '@/features/discover/catalog';
import { screenItems } from '@/features/search/screens';
import { registry } from '@/lib/registry';
import { stat, listStats } from '@/lib/stats';
import { addDays, dayKey, atMin } from '@/lib/time';
import { setAuth } from '../../../../test/mocks';
import { useTestClock } from '../../../../test/clock';
import { cutRoom, daysSinceLast, goalMessage, quitDays, quitRun, weekBars, weekCount } from '../logic';
import { AWAY_MS, onPrivateAppState, resetPrivateLock, unlockPrivate, usePrivateLock } from '../lock';
import { DEFAULT_ID, empty, seed, usePrivate, type Entry, type PrivateData, type Tracker } from '../store';

const NOW = '2026-12-10T10:00:00';
let at: number;
let today: string;
beforeEach(() => {
  registry.resetAll();
  resetPrivateLock();
  at = useTestClock(NOW, 'UTC');
  today = dayKey(at);
});

const rec = { createdAt: 0, updatedAt: 0, deletedAt: null };
const day = (ago: number, min = 600) => atMin(addDays(today, -ago), min);
const trk = (id: string, goal: Tracker['goal'], since: number | null, o: Partial<Tracker> = {}): Tracker => ({
  ...rec, id, name: id, icon: 'dot', goal, weeklyLimit: 3, archived: false, history: since === null ? [] : [{ day: addDays(today, -since), kind: goal }], ...o,
});
const ent = (trackerId: string, ago: number, id = `${trackerId}${ago}`): Entry => ({ ...rec, id, trackerId, at: day(ago) });
const data = (trackers: Tracker[], entries: Entry[] = []): PrivateData => ({ trackers, entries });

describe('private store', () => {
  it('PRIV-01 a fresh install holds no tracker and no entry, and "Private log" is the first suggestion', () => {
    const d = empty();
    expect(d.entries).toEqual([]);
    expect(d.trackers).toEqual([]);
    expect(SUGGESTIONS[0]).toBe('Private log');
  });

  it('PRIV-02 the seed differs from empty and has Quit with a 6 day streak plus Cigarettes on Cut down', () => {
    const d = seed(at);
    expect(d).not.toEqual(empty());
    const mine = d.trackers.find((t) => t.id === DEFAULT_ID)!;
    expect(mine).toMatchObject({ name: 'Private log', goal: 'quit' });
    expect(quitRun(mine, d.entries.filter((e) => e.trackerId === mine.id), today).streak).toBe(6);
    const cig = d.trackers.find((t) => t.name === 'Cigarettes')!;
    expect(cig).toMatchObject({ goal: 'cut', weeklyLimit: 10 });
    expect(d.entries.filter((e) => e.trackerId === cig.id).length).toBeGreaterThan(5);
    expect(d.entries.every((e) => e.at <= at)).toBe(true);
  });

  it('PRIV-03 one tap logs an entry with id, trackerId, at and createdAt, and Undo is a soft delete', () => {
    const e = usePrivate.getState().add(DEFAULT_ID);
    expect(e).toMatchObject({ trackerId: DEFAULT_ID, at, createdAt: at });
    expect(typeof e.id).toBe('string');
    usePrivate.getState().remove(e.id);
    expect(usePrivate.getState().entries[0]!.deletedAt).not.toBeNull();
    usePrivate.getState().restore(e.id);
    expect(usePrivate.getState().entries[0]!.deletedAt).toBeNull();
    const earlier = usePrivate.getState().add(DEFAULT_ID, day(1));
    expect(earlier.at).toBe(day(1));
  });

  it('PRIV-11 add, edit, archive, delete and restore a tracker', () => {
    const s = usePrivate.getState();
    const t = s.addTracker({ name: '  Vaping   today ', icon: 'leaf', goal: 'cut', weeklyLimit: 99 });
    expect(t).toMatchObject({ name: 'Vaping today', icon: 'leaf', goal: 'cut', weeklyLimit: 14, archived: false });
    expect(s.addTracker({ name: 'x'.repeat(50), icon: 'dot', goal: 'track', weeklyLimit: 0 })).toMatchObject({ weeklyLimit: 1 });
    expect(usePrivate.getState().trackers.find((x) => x.id !== t.id && x.name.length > 3 && x.id !== DEFAULT_ID)!.name).toHaveLength(30);
    usePrivate.getState().editTracker(t.id, { name: 'Sugar', icon: 'candy', weeklyLimit: 5 });
    expect(usePrivate.getState().trackers.find((x) => x.id === t.id)).toMatchObject({ name: 'Sugar', icon: 'candy', weeklyLimit: 5 });
    usePrivate.getState().editTracker(t.id, { name: '   ' });
    expect(usePrivate.getState().trackers.find((x) => x.id === t.id)!.name).toBe('Sugar');
    usePrivate.getState().archiveTracker(t.id, true);
    expect(usePrivate.getState().trackers.find((x) => x.id === t.id)!.archived).toBe(true);
    usePrivate.getState().removeTracker(t.id);
    expect(usePrivate.getState().trackers.find((x) => x.id === t.id)!.deletedAt).not.toBeNull();
    usePrivate.getState().restoreTracker(t.id);
    expect(usePrivate.getState().trackers.find((x) => x.id === t.id)!.deletedAt).toBeNull();
  });

  it('PRIV-10 goals are per tracker and a same day change replaces the first', () => {
    const a = usePrivate.getState().addTracker({ name: 'A', icon: 'dot', goal: 'quit', weeklyLimit: 3 });
    const b = usePrivate.getState().addTracker({ name: 'B', icon: 'dot', goal: 'cut', weeklyLimit: 3 });
    usePrivate.getState().editTracker(a.id, { goal: 'track' });
    usePrivate.getState().editTracker(a.id, { goal: 'cut' });
    const now = usePrivate.getState().trackers;
    expect(now.find((t) => t.id === a.id)!.goal).toBe('cut');
    expect(now.find((t) => t.id === a.id)!.history).toEqual([{ day: today, kind: 'cut' }]);
    expect(now.find((t) => t.id === b.id)!.goal).toBe('cut');
  });
});

describe('private logic', () => {
  const quit = (since: number, entries: Entry[] = []) => quitRun(trk('q', 'quit', since), entries, today);

  it('PRIV-04 a quit streak counts clean days since Quit began, today included', () => {
    expect(quit(0).streak).toBe(1);
    expect(quit(5).streak).toBe(6);
    expect(quit(5, [ent('q', 0)]).streak).toBe(0);
  });

  it('PRIV-05 an entry with no freeze starts the streak again', () => {
    const r = quit(5, [ent('q', 3)]);
    expect(r.streak).toBe(3);
    expect(r.freezes).toBe(0);
  });

  it('PRIV-06 a freeze is earned every 7 clean days and an entry spends it', () => {
    expect(quit(6).freezes).toBe(1);
    const r = quit(8, [ent('q', 1)]);
    // Days -8..-2 are 7 clean days (one freeze), day -1 has an entry (freeze spent), today is clean.
    expect(r).toMatchObject({ streak: 8, freezes: 0, saved: 1 });
    expect(goalMessage('quit', r, cutRoom([], 3, today))).toContain('A freeze kept your streak safe.');
  });

  it('PRIV-07 at most 2 freezes are held and 2 earned in a month', () => {
    expect(quit(27).freezes).toBe(2);
    expect(quit(40).freezes).toBe(2);
    // 21 clean days inside one month earn 3 times, only 2 count.
    useTestClock('2026-12-28T10:00:00', 'UTC');
    const t = dayKey();
    expect(quitRun(trk('m', 'quit', null, { history: [{ day: '2026-12-01', kind: 'quit' }] }), [], t).freezes).toBe(2);
  });

  it('PRIV-08 cut down shows room left, never below 0, and how far past', () => {
    const mon = '2026-12-07';
    expect(addDays(today, -3)).toBe(mon);
    const e = (n: number) => Array.from({ length: n }, (_, i) => ent('c', 0, `c${i}`));
    expect(cutRoom(e(1), 3, today)).toEqual({ limit: 3, used: 1, room: 2, over: 0 });
    expect(cutRoom(e(3), 3, today)).toMatchObject({ room: 0, over: 0 });
    expect(cutRoom(e(5), 3, today)).toMatchObject({ room: 0, over: 2 });
    // Last week does not count.
    expect(cutRoom([{ ...ent('c', 4), at: day(4) }], 3, today).used).toBe(0);
    expect(goalMessage('cut', { streak: 0, freezes: 0, saved: 0 }, cutRoom(e(1), 3, today))).toBe('Room for 2 more this week.');
    expect(goalMessage('cut', { streak: 0, freezes: 0, saved: 0 }, cutRoom(e(5), 3, today))).toContain('2 past your limit');
  });

  it('PRIV-09 just track has no streak and no clean days', () => {
    const t = trk('t', 'track', 5);
    expect(quitRun(t, [], today)).toEqual({ streak: 0, freezes: 0, saved: 0 });
    expect(quitDays(data([t]), today)).toEqual([]);
    expect(goalMessage('track', quit(0), cutRoom([], 3, today))).toBe('Just tracking. No streaks, no judging.');
  });

  it('PRIV-15 the last 4 weeks are 4 bars, oldest first', () => {
    const entries = [ent('b', 0, 'a'), ent('b', 1, 'b'), ent('b', 8, 'c'), ent('b', 15, 'd'), ent('b', 40, 'e')];
    const bars = weekBars(entries, today);
    expect(bars.map((b) => b.label)).toEqual(['3 weeks ago', '2 weeks ago', 'Last week', 'This week']);
    expect(bars.map((b) => b.count)).toEqual([0, 1, 1, 2]);
    expect(weekCount(entries, today)).toBe(2);
    expect(daysSinceLast(entries, today, at)).toBe(0);
    expect(daysSinceLast([ent('b', 3)], today, at)).toBe(3);
    expect(daysSinceLast([], today, at)).toBeNull();
  });

  it('PRIV-12 quit days are fully passed days, under Quit that day, with no entry', () => {
    const t = trk('q', 'quit', 5);
    expect(quitDays(data([t], [ent('q', 3)]), today)).toEqual([5, 4, 2, 1].map((n) => addDays(today, -n)));
    // Goal was Track before it became Quit: only the Quit days count.
    const changed = trk('q', 'quit', null, { history: [{ day: addDays(today, -6), kind: 'track' }, { day: addDays(today, -3), kind: 'quit' }] });
    expect(quitDays(data([changed]), today)).toEqual([3, 2, 1].map((n) => addDays(today, -n)));
    // Quit then Track: days after the change do not count.
    const stopped = trk('q', 'track', null, { history: [{ day: addDays(today, -4), kind: 'quit' }, { day: addDays(today, -2), kind: 'track' }] });
    expect(quitDays(data([stopped]), today)).toEqual([4, 3].map((n) => addDays(today, -n)));
  });

  it('PRIV-13 a day is listed once across Quit trackers', () => {
    const a = trk('a', 'quit', 3);
    const b = trk('b', 'quit', 5);
    const list = quitDays(data([a, b], [ent('a', 2)]), today);
    expect(list).toEqual([5, 4, 3, 2, 1].map((n) => addDays(today, -n)));
    expect(new Set(list).size).toBe(list.length);
  });

  it('PRIV-14 archived and deleted trackers give no clean days', () => {
    const live = trk('a', 'quit', 3);
    const d = data([live, trk('b', 'quit', 9, { archived: true }), trk('c', 'quit', 9, { deletedAt: 5 })]);
    expect(quitDays(d, today)).toEqual([3, 2, 1].map((n) => addDays(today, -n)));
  });
});

describe('private stat', () => {
  it('PRIV-12 private.quitDays reads the store and is the only private stat', () => {
    registry.get('private')!.applySeed(at);
    const days = stat('private.quitDays')!;
    expect(days).toEqual([5, 4, 3, 2, 1].map((n) => addDays(today, -n)));
    expect(listStats().filter((s) => s.startsWith('private.'))).toEqual(['private.quitDays']);
  });
});

describe('private lock', () => {
  const auth = () => (jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock }).authenticateAsync;
  beforeEach(() => { auth().mockClear(); setAuth({ result: { success: true }, enrolled: true }); });

  it('PRIV-16 opening asks the phone, even with app lock off', async () => {
    expect(await unlockPrivate()).toBe(true);
    expect(auth()).toHaveBeenCalledTimes(1);
    expect(usePrivateLock.getState().open).toBe(true);
  });

  it('PRIV-16 a cancelled prompt stays locked and a phone with no screen lock is sent to settings', async () => {
    setAuth({ result: { success: false, error: 'user_cancel' } });
    expect(await unlockPrivate()).toBe(false);
    expect(usePrivateLock.getState()).toMatchObject({ open: false, needsScreenLock: false });
    setAuth({ enrolled: false });
    expect(await unlockPrivate()).toBe(false);
    expect(usePrivateLock.getState().needsScreenLock).toBe(true);
  });

  it('PRIV-17 it locks after a minute in the background and not before', async () => {
    await unlockPrivate();
    onPrivateAppState('background', 1_000);
    onPrivateAppState('active', 1_000 + AWAY_MS - 1);
    expect(usePrivateLock.getState().open).toBe(true);
    onPrivateAppState('background', 5_000);
    onPrivateAppState('active', 5_000 + AWAY_MS);
    expect(usePrivateLock.getState().open).toBe(false);
  });

  it('PRIV-18 web opens with a tap and never calls the biometric prompt', async () => {
    const was = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    try {
      expect(await unlockPrivate()).toBe(true);
      expect(auth()).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', { value: was, configurable: true });
    }
  });
});

describe('private is hidden', () => {
  it('PRIV-20 it is in More and Glow but search, tips and recent shortcuts skip it', () => {
    const f = featureOf('PrivateLog')!;
    expect(f).toMatchObject({ area: 'health', name: 'Private log', quiet: true });
    expect(visible([]).some((x) => x.id === 'PrivateLog')).toBe(true);
    expect(screenItems([]).some((i) => i.to.startsWith('Private') || /private log/i.test(`${i.title} ${i.body ?? ''}`))).toBe(false);
    for (let i = 0; i < 400; i++) {
      const tip = tipFor({ off: [], opened: {}, skipped: [], tips: true }, `2026-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);
      expect(tip?.id).not.toBe('PrivateLog');
    }
    expect(shortcuts({ off: [], pins: [], opened: { PrivateLog: 99, Water: 1 } }).map((x) => x.id)).toEqual(['Water']);
  });

  const SRC = path.resolve(__dirname, '../../..');
  const walk = (dir: string): string[] => fs.readdirSync(dir).flatMap((n) => (n === '__tests__' ? [] : n.includes('.') ? [path.join(dir, n)] : walk(path.join(dir, n))));

  it('PRIV-21 quick actions, widgets, On this day, recap, brief and report never read this feature, and it sends no notification', () => {
    const readers = ['features/quick', 'features/memories', 'features/recap', 'features/shell', 'features/search/collect.ts', 'features/stories'];
    const files = readers.flatMap((r) => { const p = path.join(SRC, r); return r.endsWith('.ts') ? [p] : walk(p); });
    files.push(...['Brief', 'Report', 'Widget', 'QuickAdd', 'RecapPing'].map((n) => path.join(SRC, 'app', `${n}.tsx`)));
    for (const f of files) expect([f, /features\/private|private\.|usePrivate/.test(fs.readFileSync(f, 'utf8'))]).toEqual([f, false]);
    for (const f of walk(path.join(SRC, 'features/private'))) {
      expect([f, /scheduleDaily|registerPlanner|usePings|inbox|expo-notifications/.test(fs.readFileSync(f, 'utf8'))]).toEqual([f, false]);
    }
    const stats = fs.readFileSync(path.join(SRC, 'features/private/selectors.ts'), 'utf8');
    expect(stats.match(/id: '/g)).toHaveLength(1);
  });

  it('PRIV-22 the word for the act is nowhere', () => {
    const word = new RegExp(['mast', 'urbat'].join(''), 'i');
    const files = [
      ...walk(path.join(SRC, 'features/private')), ...walk(path.join(SRC, 'features/discover')),
      ...['PrivateLog', 'PrivateTracker', 'PrivateAdd'].map((n) => path.join(SRC, 'app', `${n}.tsx`)),
      ...fs.readdirSync(path.join(SRC, '../design/screens')).filter((f) => f.startsWith('Private')).map((f) => path.join(SRC, '../design/screens', f)),
      path.join(SRC, '../docs/specs/private.md'),
    ];
    expect(files.length).toBeGreaterThan(12);
    for (const f of files) expect([f, word.test(fs.readFileSync(f, 'utf8'))]).toEqual([f, false]);
  });
});
