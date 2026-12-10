/* PLATFORM-Stats-* rows (docs/specs/PLATFORM.md S2). Each test runs the real stat layer and stores. */
import fs from 'node:fs';
import path from 'node:path';
import { act, renderHook } from '@testing-library/react-native';

import '@/features';
import { useHabits } from '@/features/habits/store';
import { useNotes } from '@/features/notes/store';
import { useTasks } from '@/features/tasks/store';
import { useZen } from '@/features/zen/store';
import { registry } from '../registry';
import { listStats, stat, useStat, type StatId } from '../stats';
import { plural } from '../format';
import { addDays, dayKey, now } from '../time';
import { advance, useTestClock } from '../../../test/clock';

const SAMPLE: Record<string, unknown> = {
  '': undefined,
  range: { from: '2026-03-01', to: '2026-03-07' },
  day: '2026-03-10',
  days: 7,
  n: 3,
  'day and habit key': { day: '2026-03-10', habit: 'h1' },
  'habit id and month `Day`': { habitId: 'h1', month: '2026-03-01' },
  'skill id and range': { skillId: 's1', range: { from: '2026-03-01', to: '2026-03-07' } },
};

function canonical(): { id: string; arg: string }[] {
  const text = fs.readFileSync(path.resolve(__dirname, '../../../docs/specs/P1-FOUNDATIONS.md'), 'utf8');
  return [...text.matchAll(/^\| `([a-z]+\.[A-Za-z0-9]+)` \|\s*(.*?)\s*\|/gm)].map((m) => ({ id: m[1], arg: m[2].replace(/^`(.*)`$/, '$1') }));
}
const sampleOf = (id: string, arg: string) => (id in SAMPLE ? SAMPLE[id] : (SAMPLE[arg] ?? 'x'));

const habit = (name: string) => useHabits.getState().add({ name, short: name, time: 420, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Sun' });

beforeEach(() => {
  registry.resetAll();
});

describe('PLATFORM stats', () => {
  it('PLATFORM-Stats-01 on an empty snapshot every stat runs and returns 0, null or a non-NaN value', () => {
    const known = new Set<string>(listStats());
    for (const { id, arg } of canonical()) {
      expect(known.has(id)).toBe(true);
      const v = stat(id as StatId, sampleOf(id, arg) as never);
      expect({ id, nan: typeof v === 'number' && Number.isNaN(v) }).toEqual({ id, nan: false });
      if (typeof v === 'number' && id !== 'pings.onCount') expect({ id, v }).toEqual({ id, v: 0 });
    }
  });

  it('PLATFORM-Stats-02 with three habits and two ticked today doneToday is 2 and plannedToday is 3', () => {
    useTestClock('2026-03-10T12:00', 'UTC');
    const a = habit('a');
    const b = habit('b');
    habit('c');
    useHabits.getState().tick(a, '2026-03-10', true);
    useHabits.getState().tick(b, '2026-03-10', true);
    expect(stat('habits.doneToday')).toBe(2);
    expect(stat('habits.plannedToday')).toBe(3);
  });

  it('PLATFORM-Stats-04 zen.streak is 3 for three lit days up to today and 0 after a gap', () => {
    useTestClock('2026-03-10T12:00', 'UTC');
    useZen.setState({ baseGoalMin: 5 });
    const day = (d: string, secs: number) => useZen.getState().listen(d, secs);
    day('2026-03-10', 6 * 60);
    day('2026-03-09', 6 * 60);
    day('2026-03-08', 6 * 60);
    expect(stat('zen.streak')).toBe(3);
    advance(2 * 86_400_000);
    expect(dayKey()).toBe('2026-03-12');
    expect(stat('zen.streak')).toBe(0);
  });

  it('PLATFORM-Stats-09 plural gives 0 days, 1 day, 2 days and 1,000 days', () => {
    expect([0, 1, 2, 1000].map((n) => plural(n, 'day'))).toEqual(['0 days', '1 day', '2 days', '1,000 days']);
  });

  it('PLATFORM-Stats-10 a stat with no data (water.avgMl over 7 days) returns null', () => {
    expect(stat('water.avgMl', 7)).toBeNull();
  });

  it('PLATFORM-Stats-11 doneToday counts reset after local midnight in Asia/Kolkata', () => {
    useTestClock('2026-03-10T23:59:59', 'Asia/Kolkata');
    const id = habit('a');
    habit('b');
    useHabits.getState().tick(id, dayKey(), true);
    expect(stat('habits.doneToday')).toBe(1);
    advance(2000);
    expect(dayKey()).toBe('2026-03-11');
    expect(stat('habits.doneToday')).toBe(0);
  });

  it('PLATFORM-Stats-12 on the Los Angeles spring forward day day keys give one key per local day', () => {
    useTestClock('2027-03-13T12:00', 'America/Los_Angeles');
    const keys: string[] = [];
    for (let h = 0; h < 48; h++) {
      const k = dayKey(now() + h * 3_600_000);
      if (keys[keys.length - 1] !== k) keys.push(k);
    }
    expect(keys).toEqual(['2027-03-13', '2027-03-14', '2027-03-15']);
    expect(dayKey(Date.UTC(2027, 2, 14, 7, 59))).toBe('2027-03-13');
    expect(dayKey(Date.UTC(2027, 2, 14, 8, 0))).toBe('2027-03-14');
    expect(dayKey(Date.UTC(2027, 2, 15, 6, 59))).toBe('2027-03-14');
    expect(dayKey(Date.UTC(2027, 2, 15, 7, 0))).toBe('2027-03-15');
  });

  it('PLATFORM-Stats-13 addDays on 29 Feb 2028 gives 1 Mar 2028', () => {
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('PLATFORM-Stats-15 useStat does not re-render when an unrelated store changes', async () => {
    let renders = 0;
    await renderHook(() => {
      renders += 1;
      return useStat('tasks.openCount');
    });
    const before = renders;
    await act(async () => useHabits.setState({ target: 1 }));
    expect(renders).toBe(before);
    await act(async () => useTasks.getState().addTodo({ title: 'x' }));
    expect(renders).toBeGreaterThan(before);
  });

  it('PLATFORM-Stats-16 useStat recomputes when local midnight passes', async () => {
    useTestClock('2026-03-10T23:59:30', 'UTC');
    const entry = registry.get('tasks');
    const snap = jest.spyOn(entry as NonNullable<typeof entry>, 'snapshot');
    await renderHook(() => useStat('tasks.openCount'));
    const before = snap.mock.calls.length;
    await act(async () => advance(30 * 1000));
    await act(async () => advance(2000));
    expect(snap.mock.calls.length).toBeGreaterThan(before);
  });

  it('PLATFORM-Stats-17 every stat over 10,000 habit ticks and 5,000 notes runs in under 200 ms', () => {
    useHabits.setState({
      ticks: Array.from({ length: 10_000 }, (_, i) => ({
        id: `t${i}`, createdAt: i, updatedAt: i, deletedAt: null, habitId: 'h1', day: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`, source: 'tap' as const,
      })),
    });
    useNotes.setState({ notes: Array.from({ length: 5_000 }, (_, i) => ({ id: `n${i}`, deletedAt: null })) } as never);
    const rows = canonical();
    // The fastest of three runs, so a busy CI machine does not fail a stat table that is fast.
    const runs = [0, 1, 2].map(() => {
      const t0 = performance.now();
      for (const { id, arg } of rows) stat(id as StatId, sampleOf(id, arg) as never);
      return performance.now() - t0;
    });
    expect(Math.min(...runs)).toBeLessThan(200);
  });
});
