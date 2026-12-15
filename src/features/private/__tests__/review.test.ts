import '@/features';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays, atMin, dayKey } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { HANDOVER_MS, resetPrivateLock, unlockPrivate, usePrivateLock, watchPrivate } from '../lock';
import { quitDays, stopDayOf } from '../logic';
import { usePrivate, type Tracker } from '../store';
import { ICON_LABEL, TRACKER_ICONS } from '../icons';
import { setAuth } from '../../../../test/mocks';

let at: number;
let today: string;
beforeEach(() => {
  registry.resetAll();
  resetPrivateLock();
  setAuth({ result: { success: true }, enrolled: true });
  at = useTestClock('2026-12-10T10:00:00', 'UTC');
  today = dayKey(at);
});
afterEach(() => resetPrivateLock());

const days = (...ago: number[]) => ago.map((n) => addDays(today, -n));
const cleanDays = (): string[] => quitDays(usePrivate.getState(), dayKey());

/** One Quit tracker that began 5 days ago, with an entry 3 days ago. */
function quitTracker(): Tracker {
  const t = usePrivate.getState().addTracker({ name: 'Mine', icon: 'dot', goal: 'quit', weeklyLimit: 3 });
  usePrivate.setState({ trackers: usePrivate.getState().trackers.map((x) => (x.id === t.id ? { ...x, history: [{ day: addDays(today, -5), kind: 'quit' }] } : x)), entries: [{ id: 'e1', trackerId: t.id, at: atMin(addDays(today, -3), 600), createdAt: 0, updatedAt: 0, deletedAt: null }] });
  return usePrivate.getState().trackers[0]!;
}

describe('clean days that already passed stay', () => {
  it('PRIV-33 archiving a tracker keeps the clean days it already earned, and only future days stop', () => {
    const t = quitTracker();
    expect(cleanDays()).toEqual(days(5, 4, 2, 1));
    usePrivate.getState().archiveTracker(t.id, true);
    expect(usePrivate.getState().trackers[0]!.archivedAt).toBe(at);
    // Everything before the archive day stays. The archive day itself and later days give nothing.
    expect(cleanDays()).toEqual(days(5, 4, 2, 1));
    useTestClock('2026-12-14T10:00:00', 'UTC');
    expect(cleanDays()).toEqual(days(5, 4, 2, 1));
    // Bringing it back starts counting again, and the days in between were clean.
    usePrivate.getState().archiveTracker(t.id, false);
    expect(usePrivate.getState().trackers[0]!.archivedAt).toBeUndefined();
    expect(cleanDays().length).toBeGreaterThan(4);
  });

  it('PRIV-33 deleting a tracker keeps what it already earned, and the lifetime read by Spark does not drop', () => {
    const t = quitTracker();
    const before = stat('private.quitDays')!;
    usePrivate.getState().removeTracker(t.id);
    expect(stat('private.quitDays')).toEqual(before);
    useTestClock('2026-12-13T10:00:00', 'UTC');
    expect(stat('private.quitDays')).toEqual(before);
    usePrivate.getState().restoreTracker(t.id);
    expect(stat('private.quitDays')!.length).toBeGreaterThan(before.length);
  });

  it('PRIV-33 a tracker archived by an older version stops from the day it was last changed', () => {
    const t = quitTracker();
    const old = { ...t, archived: true, archivedAt: undefined, updatedAt: atMin(addDays(today, -2), 600) };
    expect(stopDayOf(old)).toBe(addDays(today, -2));
    usePrivate.setState({ trackers: [old] });
    expect(cleanDays()).toEqual(days(5, 4));
    expect(stopDayOf({ ...old, archived: false, deletedAt: atMin(addDays(today, -1), 600) })).toBe(addDays(today, -1));
  });
});

describe('the lock follows what is showing', () => {
  beforeEach(() => jest.useFakeTimers());

  it('PRIV-31 the lock closes a moment after the last Private log screen stops showing', async () => {
    await unlockPrivate();
    const release = watchPrivate();
    release();
    expect(usePrivateLock.getState().open).toBe(true);
    jest.advanceTimersByTime(HANDOVER_MS);
    expect(usePrivateLock.getState().open).toBe(false);
  });

  it('PRIV-31 moving from one Private log screen to the next keeps the lock open', async () => {
    await unlockPrivate();
    const first = watchPrivate();
    const second = watchPrivate();
    first();
    jest.advanceTimersByTime(HANDOVER_MS * 3);
    expect(usePrivateLock.getState().open).toBe(true);
    // The other way round: one lets go, the next takes over inside the grace time.
    const third = watchPrivate();
    second();
    third();
    const fourth = watchPrivate();
    jest.advanceTimersByTime(HANDOVER_MS * 3);
    expect(usePrivateLock.getState().open).toBe(true);
    fourth();
    fourth();
    jest.advanceTimersByTime(HANDOVER_MS);
    expect(usePrivateLock.getState().open).toBe(false);
  });
});

describe('words on screen', () => {
  it('PRIV-35 every icon has a human word', () => {
    for (const k of TRACKER_ICONS) {
      expect(ICON_LABEL[k]).toMatch(/^[A-Z][a-z]+$/);
      expect(ICON_LABEL[k].toLowerCase()).toBe(k);
    }
  });
});
