import fs from 'node:fs';
import path from 'node:path';
import { act, renderHook } from '@testing-library/react-native';

import '@/features';
import { useHabits } from '@/features/habits/store';
import { useWater } from '@/features/water/store';
import { useNotes } from '@/features/notes/store';
import { inboxAdd, markAllRead, useInbox } from '../inbox';
import { defineStat, listStats, registerStats, stat, useStat, type StatId } from '../stats';
import { advance, useTestClock } from '../../../test/clock';

declare module '../stats' {
  interface StatMap {
    'test.habitKeys': { arg: void; value: string[] };
    'test.dayName': { arg: void; value: string };
    'test.atEcho': { arg: void; value: number };
    'test.dup': { arg: void; value: number };
    'test.argEcho': { arg: number; value: number };
  }
}

const habitKeys = defineStat({ id: 'test.habitKeys', needs: ['habits'], fn: (s) => s.habits.ticks.map((t) => t.habitId) });
const dayName = defineStat({ id: 'test.dayName', needs: ['water'], daily: true, fn: (_s, at) => String(at) });
const atEcho = defineStat({ id: 'test.atEcho', needs: [], fn: (_s, at) => at });
const argEcho = defineStat({ id: 'test.argEcho', needs: [], fn: (_s, _at, n) => n * 2 });
registerStats([habitKeys, dayName, atEcho, argEcho]);

/** Counts of settings that start on for a new user (Pings switches). They are defaults, not data. */
const DEFAULT_ON = new Set<string>(['pings.onCount']);

/** The documented sample argument for each shape of argument in the F5.1 table. */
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
  const rows = [...text.matchAll(/^\| `([a-z]+\.[A-Za-z0-9]+)` \|\s*(.*?)\s*\|/gm)];
  return rows.map((m) => ({ id: m[1], arg: m[2].replace(/^`(.*)`$/, '$1') }));
}

describe('stats', () => {
  it('FOUND-Stats-01 a second stat with the same id throws and names it', () => {
    registerStats([defineStat({ id: 'test.dup', needs: [], fn: () => 1 })]);
    expect(() => registerStats([defineStat({ id: 'test.dup', needs: [], fn: () => 2 })])).toThrow('test.dup');
  });

  it('FOUND-Stats-02 every stat runs on an empty snapshot with its sample argument', () => {
    for (const { id, arg } of canonical()) {
      const sample = id in SAMPLE ? SAMPLE[id] : (SAMPLE[arg] ?? 'x');
      const value = stat(id as StatId, sample as never);
      expect(Number.isNaN(value)).toBe(false);
      if (typeof value === 'number' && !DEFAULT_ON.has(id)) expect({ id, value }).toEqual({ id, value: 0 });
    }
  });

  it('FOUND-Stats-03 a stat does not re-render when a store it does not need changes', async () => {
    let renders = 0;
    await renderHook(() => {
      renders += 1;
      return useStat('test.habitKeys');
    });
    const before = renders;
    await act(async () => useWater.setState({ goal: 1234 } as never));
    expect(renders).toBe(before);
  });

  it('FOUND-Stats-04 a daily stat recomputes once when the local day changes', async () => {
    useTestClock('2026-03-10T23:59:30', 'UTC');
    let renders = 0;
    const { result } = await renderHook(() => {
      renders += 1;
      return useStat('test.dayName');
    });
    const first = result.current;
    const before = renders;
    await act(async () => advance(2 * 60_000));
    expect(result.current).not.toBe(first);
    expect(renders - before).toBe(1);
  });

  it('FOUND-Stats-05 a new array with equal items does not re-render', async () => {
    let renders = 0;
    const { result } = await renderHook(() => {
      renders += 1;
      return useStat('test.habitKeys');
    });
    const first = result.current;
    const before = renders;
    await act(async () => useHabits.setState({ target: 1 }));
    expect(result.current).toBe(first);
    expect(renders).toBe(before);
  });

  it('FOUND-Stats-06 stat passes the explicit instant and the argument to fn', () => {
    expect(stat('test.atEcho', undefined, 424242)).toBe(424242);
    expect(stat('test.argEcho', 21)).toBe(42);
  });

  it('FOUND-Stats-07 every canonical id from the F5.1 table is registered', () => {
    const registered = new Set<string>(listStats());
    const missing = canonical().filter((c) => !registered.has(c.id)).map((c) => c.id);
    expect(missing).toEqual([]);
    expect(canonical().length).toBeGreaterThan(100);
  });

  it('FOUND-Stats-08 every stat runs once over 10,000 ticks and 5,000 notes in under 200 ms', () => {
    const ticks = Array.from({ length: 10_000 }, (_, i) => ({
      id: `t${i}`, createdAt: i, updatedAt: i, deletedAt: null, habitId: 'h1', day: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`, source: 'tap' as const,
    }));
    useHabits.setState({ ticks });
    useNotes.setState({ notes: Array.from({ length: 5_000 }, (_, i) => ({ id: `n${i}`, deletedAt: null })) } as never);
    const t0 = performance.now();
    for (const { id, arg } of canonical()) stat(id as StatId, (id in SAMPLE ? SAMPLE[id] : (SAMPLE[arg] ?? 'x')) as never);
    expect(performance.now() - t0).toBeLessThan(200);
  });

  it('F5 inbox.unread counts live items with no readAt and follows the inbox store', async () => {
    expect(stat('inbox.unread')).toBe(0);
    const { result } = await renderHook(() => useStat('inbox.unread'));
    await act(async () => {
      inboxAdd({ key: 'water:1', fireAt: 1, kind: 'water', title: 'Water', body: 'Drink', to: 'Water', source: 'delivered' });
    });
    expect(result.current).toBe(1);
    await act(async () => markAllRead());
    expect(result.current).toBe(0);
    useInbox.setState({ items: [] });
  });
});
