import { File, Paths } from 'expo-file-system';
import { deepEqual } from '@/lib/deep';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { nextOccurrence } from '@/lib/notify';
import { useTestClock, advance } from '../../../../test/clock';
import { adoptZenMedia } from '../legacy';
import type { ZenSession } from '../logic';
import { breath, counts, creditSplit, fileError, goalFor, isLit, nameFromFile, reminderLine, spokenTime, zenBest, zenStreak, type ZenLog } from '../logic';
import { planZen } from '../planners';
import { toV2, useZen } from '../store';
import '../selectors';

const D = '2026-12-10';
const logOf = (day: string, secs: number) => create<ZenLog>({ id: day, day, secs });
const ctx = { now: Date.UTC(2026, 11, 10, 9), dropSeed: <T,>(l: T[], s: T[]) => l.filter((r) => !s.some((x) => deepEqual(x, r))) };

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${D}T07:00`);
});

describe('zen rules', () => {
  it('GROW-Meditate-02 with a 10 minute goal 600 seconds counts and 599 does not', () => {
    expect(counts(600, 10)).toBe(true);
    expect(counts(599, 10)).toBe(false);
  });

  it('GROW-Meditate-03 a goal changed today applies from tomorrow, so past lit days stay lit', () => {
    const logs = [logOf('2026-12-09', 600), logOf(D, 700)];
    const history = [{ from: '2026-12-11', goalMin: 20 }];
    expect(isLit(logs, 10, history, '2026-12-09')).toBe(true);
    expect(goalFor(10, history, D)).toBe(10);
    expect(goalFor(10, history, '2026-12-11')).toBe(20);
    expect(isLit(logs, 10, history, D)).toBe(true);
    expect(isLit([logOf('2026-12-11', 700)], 10, history, '2026-12-11')).toBe(false);
  });

  it('GROW-Meditate-04 lit D-1 and D-2 with a partial today is 2, not 3', () => {
    const logs = [logOf('2026-12-08', 600), logOf('2026-12-09', 900), logOf(D, 120)];
    expect(zenStreak(logs, 10, [], D)).toBe(2);
    expect(zenStreak([...logs.slice(0, 2), logOf(D, 600)], 10, [], D)).toBe(3);
    expect(zenBest(logs, 10, [])).toBe(2);
  });

  it('GROW-Meditate-15 listening across midnight splits between the two days', () => {
    const end = atMin('2026-12-11', 2);
    const parts = creditSplit(end, 300);
    expect(parts).toEqual([{ day: D, secs: 180 }, { day: '2026-12-11', secs: 120 }]);
    expect(creditSplit(atMin(D, 600), 60)).toEqual([{ day: D, secs: 60 }]);
    expect(creditSplit(atMin(D, 600), 0)).toEqual([]);
  });

  it('GROW-MeditatePlay-11 the breath clock reads scale 0.78, 1, 0.78 and in, out, in at 0, 4 and 8 seconds', () => {
    expect([0, 4000, 8000].map((t) => Number(breath(t).scale.toFixed(2)))).toEqual([0.78, 1, 0.78]);
    expect([0, 4000, 8000].map((t) => breath(t).phase)).toEqual(['in', 'out', 'in']);
    expect(breath(2000).phase).toBe('in');
    expect(breath(6000).phase).toBe('out');
  });

  it('GROW-MeditateAdd-03 a file name becomes a title', () => {
    expect(nameFromFile('morning-calm.mp3')).toBe('Morning calm');
    expect(nameFromFile('a'.repeat(100) + '.mp3')).toHaveLength(100);
  });

  it('GROW-MeditateAdd-05 GROW-MeditateAdd-06 short, long and unreadable files are refused with their own copy', () => {
    expect(fileError(5, 1000)).toBe('That file is too short');
    expect(fileError(4 * 3600, 1000)).toBe('That file is too big for Betterish');
    expect(fileError(600, 600 * 1024 * 1024)).toBe('That file is too big for Betterish');
    expect(fileError(0, 100)).toBe('Cannot play this file. Try an mp3, m4a or wav');
    expect(fileError(600, 5_000_000)).toBeNull();
  });

  it('GROW-MeditatePlay-15 spoken time names minutes and seconds', () => {
    expect(spokenTime(252, 720)).toBe('4 minutes 12 seconds of 12 minutes');
  });

  it('GROW-Meditate-14 the reminder line reads Off or Daily with the time', () => {
    expect(reminderLine(null, () => 'x')).toBe('Off');
    expect(reminderLine(435, () => '7:15 am')).toBe('Daily, 7:15 am');
  });
});

describe('zen store', () => {
  it('GROW-Meditate-01 a fresh store has no sessions, no log and no reminder', () => {
    const s = useZen.getState();
    expect([s.sessions, s.log, s.goalHistory]).toEqual([[], [], []]);
    expect(s.reminderMin).toBeNull();
    expect(stat('zen.streak')).toBeNull();
    expect(stat('zen.sessionCount')).toBeNull();
  });

  it('GROW-Meditate-05 a day at 599 seconds becomes lit with one more second', () => {
    useZen.getState().listen(D, 599);
    expect(stat('zen.streak')).toBe(0);
    useZen.getState().listen(D, 1);
    expect(stat('zen.streak')).toBe(1);
  });

  it('GROW-Meditate-18 the zen streak stat goes from none to 1 day when the goal is reached', () => {
    expect(stat('zen.streak')).toBeNull();
    useZen.getState().listen(D, 600);
    expect(stat('zen.streak')).toBe(1);
    expect(stat('zen.best')).toBe(1);
    expect(stat('zen.minutesToday')).toBe(10);
  });

  it('GROW-Meditate-03 setGoal applies from tomorrow and a second change the same day replaces the first', () => {
    useZen.getState().setGoal(20, D);
    useZen.getState().setGoal(15, D);
    expect(useZen.getState().goalHistory).toEqual([{ from: '2026-12-11', goalMin: 15 }]);
    expect(useZen.getState().baseGoalMin).toBe(10);
  });

  it('GROW-Meditate-15 credit splits listening that crossed midnight into two day rows', () => {
    useZen.getState().credit(atMin('2026-12-11', 1), 180);
    const log = useZen.getState().log;
    expect(log.map((l) => [l.day, l.secs])).toEqual([[D, 120], ['2026-12-11', 60]]);
  });

  it('GROW-Meditate-15 a day is capped at 24 hours', () => {
    useZen.getState().listen(D, 20 * 3600);
    useZen.getState().listen(D, 20 * 3600);
    expect(useZen.getState().log[0].secs).toBe(24 * 3600);
  });

  it('GROW-Meditate-10 removing a session soft deletes it, undo restores it, finalize drops it', () => {
    const id = useZen.getState().addSession({ name: 'Calm', kind: 'Morning', secs: 600, fade: true, origin: 'calm.mp3', bytes: 1 });
    useZen.getState().removeSession(id);
    expect(stat('zen.sessionCount')).toBeNull();
    useZen.getState().restoreSession(id);
    expect(stat('zen.sessionCount')).toBe(1);
    useZen.getState().removeSession(id);
    useZen.getState().finalizeSession(id);
    expect(useZen.getState().sessions).toEqual([]);
  });

  it('GROW-Meditate-01 the demo seed is the artboard sample: four sessions, a 9 day streak and a 6:30 reminder', () => {
    registry.get('zen')?.applySeed(Date.now());
    expect(stat('zen.sessionCount')).toBe(4);
    expect(stat('zen.streak')).toBe(9);
    expect(useZen.getState().reminderMin).toBe(390);
    expect(useZen.getState().sessions.every((s) => s.sample)).toBe(true);
  });
});

describe('zen reminder', () => {
  it('GROW-Meditate-14 with the reminder off there is no ping', () => {
    expect(planZen(useZen.getState(), Date.now())).toEqual([]);
  });

  it('GROW-Meditate-12 a reminder at 7:15 am is one daily zen ping', () => {
    useZen.getState().setReminder(435);
    const [req] = planZen(useZen.getState(), Date.now());
    expect(req).toMatchObject({ kind: 'zen', when: { type: 'daily', min: 435 }, to: 'Meditate' });
    expect(req.skip).toBeUndefined();
  });

  it('GROW-Meditate-13 once the goal is met today the ring is skipped and tomorrow remains', () => {
    useTestClock(`${D}T06:00`);
    useZen.getState().setReminder(435);
    useZen.getState().listen(D, 600);
    const [req] = planZen(useZen.getState(), Date.now());
    expect(req.skip).toEqual([D]);
    expect(nextOccurrence(req, Date.now())!.at).toBe(atMin('2026-12-11', 435));
  });

  it('GROW-Meditate-12 the ping opens the last played session', () => {
    const id = useZen.getState().addSession({ name: 'Calm', kind: 'Morning', secs: 600, fade: true, origin: 'calm.mp3', bytes: 1 });
    useZen.getState().played(id);
    useZen.getState().setReminder(435);
    expect(planZen(useZen.getState(), Date.now())[0]).toMatchObject({ to: 'MeditatePlay', params: { id } });
  });
});

describe('zen migration', () => {
  const sample = (name: string, size = 0) => ({ uri: null, name, size, place: 'Downloads folder' });
  const v1Sessions = () => [
    { id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, file: sample('morning-calm.mp3', 11 * 1024 * 1024) },
    { id: 'z2', name: 'Sleep body scan', kind: 'Sleep', secs: 1200, fade: true, file: sample('body-scan.m4a') },
    { id: 'z3', name: 'Box breathing', kind: 'Breathing', secs: 300, fade: true, file: sample('box-breath.mp3') },
    { id: 'z4', name: 'Before a big day', kind: 'Focus', secs: 480, fade: true, file: sample('focus.mp3') },
  ];
  // As apk-141bb7b wrote it on install day 10 Dec: the day before gets 600 s, older days the stepped values.
  const v1Log = () => Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`2026-12-0${9 - i}`, 600 + ((i * 97) % 300)]));

  it('GROW-Meditate-01 the untouched v1 seed is dropped', () => {
    const out = toV2({ sessions: v1Sessions(), log: v1Log(), goalMin: 10, reminder: '6:30 am' }, ctx as never) as Record<string, unknown>;
    expect(out.sessions).toEqual([]);
    expect(out.log).toEqual([]);
    expect(out.reminderMin).toBeNull();
  });

  it('GROW-Meditate-03 a real v1 user keeps every lit day: the 5 minute rule stays for the past and the goal starts tomorrow', () => {
    const log = { '2026-12-08': 320, '2026-12-09': 400 };
    const out = toV2({ sessions: [{ id: 'mine', name: 'Mine', kind: 'Sleep', secs: 900, fade: false, file: { uri: 'file:///cache/mine.mp3', name: 'mine.mp3', size: 9, place: 'On your phone' } }], log, goalMin: 15, reminder: '6:30 am' }, ctx as never) as unknown as {
      sessions: { legacyUri: string; media: null; sample: boolean }[]; log: ZenLog[]; baseGoalMin: number; goalHistory: { from: string; goalMin: number }[];
    };
    expect(out.sessions[0]).toMatchObject({ legacyUri: 'file:///cache/mine.mp3', media: null, sample: false });
    expect(out.baseGoalMin).toBe(5);
    expect(out.goalHistory).toEqual([{ from: '2026-12-11', goalMin: 15 }]);
    expect(zenStreak(out.log, out.baseGoalMin, out.goalHistory, '2026-12-09')).toBe(2);
  });

  it('FOUND-Store-08 a user session is converted even when the legacy step already removed the sample log, goal and reminder', () => {
    const out = toV2({ sessions: [{ id: 'mine', name: 'Mine', kind: 'Sleep', secs: 900, fade: false, file: { uri: 'file:///cache/mine.mp3', name: 'mine.mp3', size: 9, place: 'x' } }] }, ctx as never) as unknown as {
      sessions: Record<string, unknown>[]; log: unknown[]; reminderMin: unknown;
    };
    expect(out.sessions[0]).toMatchObject({ id: 'mine', legacyUri: 'file:///cache/mine.mp3', origin: 'mine.mp3', bytes: 9, loop: false, deletedAt: null });
    expect(out.sessions[0]).not.toHaveProperty('file');
    expect(out.log).toEqual([]);
    expect(out.reminderMin).toBeNull();
  });

  it('GROW-Meditate-04 the 9 sample days before install go and the user days after it stay', () => {
    const log = { ...v1Log(), '2026-12-10': 200, '2026-12-11': 640 };
    const out = toV2({ sessions: [], log, goalMin: 10, reminder: '6:30 am' }, ctx as never) as unknown as { log: ZenLog[] };
    expect(out.log.map((l) => [l.day, l.secs])).toEqual([['2026-12-10', 200], ['2026-12-11', 640]]);
  });

  it('GROW-Media-06 GROW-Media-07 old cache audio is moved when present and flagged missing when gone', async () => {
    const f = new File(Paths.cache, 'mine.mp3');
    f.create({ intermediates: true });
    f.write(new Uint8Array(3000));
    const at = Date.now();
    const row = (id: string, legacyUri: string) => ({ ...create<ZenSession>({ name: id, kind: 'Sleep' as const, secs: 600, fade: true, loop: false, media: null, legacyUri, missing: false, origin: `${id}.mp3`, bytes: 3000, lastPlayedAt: null, sample: false }, at), id });
    useZen.setState({ sessions: [row('here', f.uri), row('gone', 'file:///data/user/0/lokin/cache/nope.mp3')] });
    const res = await adoptZenMedia();
    const [here, gone] = useZen.getState().sessions;
    expect(res).toMatchObject({ moved: 1, missing: 1 });
    expect(here.media?.path).toMatch(/^media\/zen\/.+\.mp3$/);
    expect(gone).toMatchObject({ media: null, legacyUri: null, missing: true });
  });
});

describe('zen clock', () => {
  it('GROW-Grow-18 advancing past midnight moves the day', () => {
    useTestClock(`${D}T23:59`);
    advance(120_000);
    expect(creditSplit(Date.now(), 60)[0].day).toBe('2026-12-11');
  });
});
