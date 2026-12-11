import AsyncStorage from '@react-native-async-storage/async-storage';

import { registry } from '@/lib/registry';
import { storage } from '@/lib/storage';
import { addDays } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { migrateHabitsV1, v1SeedData, type V1Data } from '../legacy';
import { empty, seed, useHabits } from '../store';
import { habitStreak, mainStreak } from '../streak';
import type { HabitsData } from '../types';
import { settled, TODAY } from './helpers';

const ctx = { now: 1_700_000_000_000, dropSeed: <T,>(l: T[]) => l };
const migrate = (v1: V1Data) => migrateHabitsV1(v1 as never, ctx) as unknown as HabitsData;

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
});

describe('habits v1 to v2', () => {
  it('PLATFORM-Store-02 a first run sample nobody touched goes, with its ticks', () => {
    const out = migrate(v1SeedData(TODAY));
    expect(out.habits).toEqual([]);
    expect(out.ticks).toEqual([]);
  });

  it('keeps a seed habit the user changed, with its ticks, and drops the others', () => {
    const v1 = v1SeedData(TODAY);
    v1.habits = v1.habits.map((h) => (h.id === 'read' ? { ...h, time: 1300 } : h));
    const out = migrate(v1);
    expect(out.habits.map((h) => h.id)).toEqual(['read']);
    expect(out.ticks.every((t) => t.habitId === 'read')).toBe(true);
    expect(out.ticks.length).toBeGreaterThan(5);
  });

  it('keeps a seed habit the user ticked after install', () => {
    const v1 = v1SeedData(TODAY);
    v1.log[TODAY] = [...(v1.log[TODAY] ?? []), 'read'];
    const out = migrate(v1);
    expect(out.habits.map((h) => h.id)).toEqual(['read']);
    expect(out.ticks.some((t) => t.day === TODAY)).toBe(true);
  });

  it('TODAY-Streak-10 turns the log into one tick record per habit and day and keeps the habit', () => {
    const v1: V1Data = {
      habits: [{ id: 'mine', name: 'Stretch', short: 'Stretch', time: 450, days: [true, true, true, true, true, false, false], pauseIn: ['Sick'], counts: true, icon: 'Heart', best: 9, since: '2026-11-01' }],
      log: { '2026-12-08': ['mine'], '2026-12-09': ['mine'] },
      frozen: [], freezes: 1, target: 'all', mainBest: 9, settled: '2026-12-09', litRun: 2,
    };
    const out = migrate(v1);
    expect(out.habits).toHaveLength(1);
    expect(out.habits[0]).toMatchObject({ id: 'mine', name: 'Stretch', time: 450, activeFrom: '2026-11-01', order: 0, archivedAt: null, deletedAt: null });
    expect(out.ticks.map((t) => [t.habitId, t.day])).toEqual([['mine', '2026-12-08'], ['mine', '2026-12-09']]);
    expect(out.target).toBe('all');
    expect(out.settledThrough).toBe('');
    expect(out.snapshots).toEqual([]);
  });

  it('a settle after the move rebuilds the same streak the user saw', () => {
    const v1: V1Data = {
      habits: [{ id: 'mine', name: 'Stretch', short: 'Stretch', time: 450, days: [true, true, true, true, true, true, true], pauseIn: ['Sick'], counts: true, icon: 'Heart', best: 0, since: addDays(TODAY, -20) }],
      log: Object.fromEntries([1, 2, 3, 4, 5].map((o) => [addDays(TODAY, -o), ['mine']])),
      frozen: [], freezes: 0, target: 1, mainBest: 5, settled: addDays(TODAY, -1), litRun: 5,
    };
    const data = settled(migrate(v1));
    expect(mainStreak(data, {}, TODAY).n).toBe(5);
    expect(habitStreak(data, data.habits[0], {}, TODAY)).toBe(5);
  });

  it('survives a store that has nothing in it', () => {
    expect(migrateHabitsV1({}, ctx)).toEqual({ habits: [], archived: [], ticks: [], snapshots: [], skips: [], celebrations: [], target: 3, settledThrough: '' });
  });

  it('PLATFORM-Store-03 the real store migrates a saved v1 value when it loads', async () => {
    const v1: V1Data = {
      habits: [{ id: 'mine', name: 'Stretch', short: 'Stretch', time: 450, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Heart', best: 3, since: '2026-12-01' }],
      log: { '2026-12-09': ['mine'] }, frozen: [], freezes: 0, target: 1, mainBest: 1, settled: '2026-12-09', litRun: 1,
    };
    await storage.remove('lokin.habits');
    await AsyncStorage.setItem('lokin.habits', JSON.stringify({ state: v1, version: 1 }));
    await useHabits.persist.rehydrate();
    const s = useHabits.getState();
    expect(s.habits.map((h) => h.id)).toEqual(['mine']);
    expect(s.ticks).toHaveLength(1);
    expect(s.ticks[0]).toMatchObject({ habitId: 'mine', day: '2026-12-09' });
  });
});

describe('habits seed', () => {
  it('TODAY-Main-03 the artboard sample gives a 24 day streak and the five flames', () => {
    const at = Date.UTC(2026, 11, 10, 9);
    const data = { ...empty(), ...seed(at) };
    expect(data.habits.map((h) => h.name)).toEqual(['Wake up', 'Paath pooja', 'Gym', 'Office', 'Read']);
    const modes = {};
    expect(mainStreak(data, modes, TODAY).n).toBe(24);
    const streaks = Object.fromEntries(data.habits.map((h) => [h.short, habitStreak(data, h, modes, TODAY)]));
    expect(streaks).toEqual({ Wake: 25, Pooja: 42, Gym: 13, Office: 9, Read: 6 });
  });
});

describe('habits v1 to v2 after the central sample drop (the real upgrade path)', () => {
  const pipeline = (v1: V1Data) => {
    const { dropLegacySeed } = require('@/lib/legacy-seeds') as typeof import('@/lib/legacy-seeds');
    return migrate(dropLegacySeed('habits', JSON.parse(JSON.stringify(v1))) as never);
  };
  it('FOUND-Store-08 habits: a sample habit the user kept ticking after install keeps its row and ticks', () => {
    const install = addDays(TODAY, -5);
    const v1 = v1SeedData(install);
    for (let i = 1; i <= 5; i++) { const k = addDays(install, i); v1.log[k] = [...(v1.log[k] ?? []), 'gym']; }
    const out = pipeline(v1);
    expect(out.habits.map((h) => h.id)).toEqual(['gym']);
    expect(out.habits[0]).toMatchObject({ name: 'Gym', archivedAt: null });
    expect(out.ticks.filter((t) => t.habitId === 'gym' && t.day > install)).toHaveLength(5);
  });
  it('FOUND-Store-08 habits: a sample habit last ticked long ago comes back archived, never lost', () => {
    const install = addDays(TODAY, -40);
    const v1 = v1SeedData(install);
    v1.log[addDays(install, 1)] = ['read'];
    v1.log[addDays(install, 30)] = ['wake'];
    const out = pipeline(v1);
    expect(out.archived.map((h) => h.id)).toEqual(['read']);
    expect(out.habits.map((h) => h.id)).toEqual(['wake']);
  });
  it('FOUND-Store-08 habits: the untouched sample still goes entirely', () => {
    const out = pipeline(v1SeedData(TODAY));
    expect(out.habits).toEqual([]);
    expect(out.archived).toEqual([]);
    expect(out.ticks).toEqual([]);
  });
});
