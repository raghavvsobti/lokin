import { router } from 'expo-router';

import { registry } from '@/lib/registry';
import { addDays, dayKey } from '@/lib/time';
import { useToday } from '@/features/today/store';
import { useTestClock } from '../../../../test/clock';
import { pendingCelebrations, tickHabit } from '../actions';
import { useHabits } from '../store';
import { habitBest, habitStreak, mainBest, mainStreak, replay } from '../streak';
import { range, TODAY } from './helpers';

const d = (o: number) => addDays(TODAY, o);
const modes = () => useToday.getState().modeDays;
const NEW = { short: 'Gym', time: 420, days: [true, true, true, true, true, true, true], pauseIn: [] as never[], counts: true, icon: 'Dumbbell' as const };

/** A habit made `daysAgo` days back, ticked on the given offsets. */
function habitWithTicks(name: string, ticked: number[], daysAgo = 40) {
  const s = useHabits.getState();
  const id = s.add({ ...NEW, name, short: name });
  useHabits.setState((x) => ({ settledThrough: '', habits: x.habits.map((h) => (h.id === id ? { ...h, activeFrom: d(-daysAgo), flameFrom: d(-daysAgo) } : h)) }));
  for (const o of ticked) useHabits.getState().tick(id, d(o), true, 'backfill');
  return id;
}

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  jest.mocked(router.push).mockClear();
});

describe('tickHabit', () => {
  it('TODAY-Celebrate-08 ticking day 7 opens Celebrate once, and a tick after an untick does not', () => {
    const id = habitWithTicks('Pooja', range(-1, -6));
    tickHabit(id, TODAY);
    expect(router.push).toHaveBeenCalledTimes(1);
    for (const c of useHabits.getState().celebrations) useHabits.getState().markCelebrated(c.id);
    tickHabit(id, TODAY); // untick
    tickHabit(id, TODAY); // tick again
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(useHabits.getState().celebrations).toHaveLength(2);
  });

  it('TODAY-Streak-21 ticking day 7 and taking it back leaves no best and no celebration', () => {
    const id = habitWithTicks('Pooja', range(-1, -6));
    const h = () => useHabits.getState().habits.find((x) => x.id === id)!;
    tickHabit(id, TODAY, false);
    expect(habitBest(useHabits.getState(), h(), modes(), TODAY)).toBe(7);
    expect(useHabits.getState().celebrations).toHaveLength(2);
    tickHabit(id, TODAY, false);
    expect(habitBest(useHabits.getState(), h(), modes(), TODAY)).toBe(6);
    expect(useHabits.getState().celebrations).toHaveLength(0);
  });

  it('TODAY-Streak-23 a late tick that makes the run 14 queues one celebration for the next open', () => {
    const id = habitWithTicks('Read', [...range(0, -11), -13]);
    expect(pendingCelebrations()).toHaveLength(0);
    tickHabit(id, d(-12), true);
    expect(router.push).not.toHaveBeenCalled();
    const queued = pendingCelebrations();
    expect(queued.map((c) => [c.scope, c.n])).toContainEqual([id, 14]);
  });

  it('TODAY-Streak-24 the habit and the main flame both reach 7: main comes first', () => {
    const id = habitWithTicks('Pooja', range(-1, -6));
    useHabits.getState().setTarget(1);
    const res = tickHabit(id, TODAY)!;
    expect(res.celebrations.map((c) => c.scope)).toEqual(['main', id]);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(pendingCelebrations().map((c) => c.scope)).toEqual(['main', id]);
  });

  it('TODAY-Celebrate-09 queued celebrations come main first, then habits by streak', () => {
    const a = habitWithTicks('A', range(-1, -6));
    const b = habitWithTicks('B', range(-1, -13));
    tickHabit(a, TODAY, false);
    tickHabit(b, TODAY, false);
    const order = pendingCelebrations().map((c) => c.scope);
    expect(order[0]).toBe('main');
    expect(order.slice(1)).toEqual([b, a]);
  });
});

describe('closed days', () => {
  it('TODAY-Habit-05 ticking a frozen day gives the freeze back', () => {
    // 7 lit days, one missed day (yesterday), today open.
    const id = habitWithTicks('Walk', range(-2, -8), 12);
    useHabits.getState().setTarget(1);
    useHabits.getState().settle();
    expect(replay(useHabits.getState().snapshots).frozen).toEqual([d(-1)]);
    tickHabit(id, d(-1), false);
    const r = replay(useHabits.getState().snapshots);
    expect(r.frozen).toEqual([]);
    expect(r.freezes).toBe(1);
    expect(mainStreak(useHabits.getState(), modes(), TODAY).n).toBe(8);
  });

  it('TODAY-Habit-07 taking the late tick back spends the freeze again', () => {
    const id = habitWithTicks('Walk', range(-2, -8), 12);
    useHabits.getState().setTarget(1);
    useHabits.getState().settle();
    tickHabit(id, d(-1), false);
    tickHabit(id, d(-1), false);
    const r = replay(useHabits.getState().snapshots);
    expect(r.frozen).toEqual([d(-1)]);
    expect(r.freezes).toBe(0);
  });

  it('TODAY-HabitAdd-10 editing a habit leaves the closed days as they were', () => {
    const id = habitWithTicks('Walk', range(-1, -30), 40);
    useHabits.getState().settle();
    const before = useHabits.getState().snapshots.map((s) => [s.day, s.state, s.planned.length]);
    useHabits.getState().update(id, { days: [false, false, false, false, false, false, false], counts: false });
    expect(useHabits.getState().snapshots.map((s) => [s.day, s.state, s.planned.length])).toEqual(before);
    expect(mainStreak(useHabits.getState(), modes(), TODAY).n).toBe(30);
  });

  it('TODAY-HabitAdd-12 archiving keeps the ticks and the history, restoring brings the habit back', () => {
    const id = habitWithTicks('Walk', range(-1, -10), 12);
    useHabits.getState().settle();
    useHabits.getState().archive(id);
    const s = useHabits.getState();
    expect(s.habits).toHaveLength(0);
    expect(s.archived.map((h) => h.id)).toEqual([id]);
    expect(s.ticks.filter((t) => t.deletedAt === null)).toHaveLength(10);
    expect(mainBest(s, modes(), TODAY)).toBe(10);
    useHabits.getState().restore(id);
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual([id]);
    expect(habitStreak(useHabits.getState(), useHabits.getState().habits[0], modes(), TODAY)).toBe(10);
  });

  it('TODAY-Streak-12 a habit made on a lit day does not unlight it', () => {
    const id = habitWithTicks('Walk', [0], 5);
    useHabits.getState().setTarget('all');
    const late = useHabits.getState().add({ ...NEW, name: 'Late', short: 'Late' });
    const s = useHabits.getState();
    expect(s.habits.find((h) => h.id === late)!.flameFrom).toBe(d(1));
    expect(mainStreak(s, modes(), TODAY).n).toBe(1);
    expect(id).toBeTruthy();
  });

  it('a clock that goes back never moves settledThrough back', () => {
    habitWithTicks('Walk', range(-1, -3), 5);
    useHabits.getState().settle();
    const through = useHabits.getState().settledThrough;
    expect(through).toBe(d(-1));
    useTestClock('2026-12-08T09:00');
    useHabits.getState().settle();
    expect(useHabits.getState().settledThrough).toBe(through);
    expect(dayKey()).toBe('2026-12-08');
  });
});

describe('routine order', () => {
  it('TODAY-Routine-04 a move writes one record', () => {
    const a = habitWithTicks('A', []);
    habitWithTicks('B', []);
    habitWithTicks('C', []);
    const before = useHabits.getState().habits.map((h) => ({ id: h.id, order: h.order, updatedAt: h.updatedAt }));
    useTestClock('2026-12-10T09:05');
    useHabits.getState().move(0, 2);
    const after = useHabits.getState().habits;
    expect(after.map((h) => h.name)).toEqual(['B', 'C', 'A']);
    const changed = after.filter((h, i) => h.order !== before.find((b) => b.id === h.id)!.order || h.updatedAt !== before.find((b) => b.id === h.id)!.updatedAt && i >= 0 && h.id === a);
    expect(changed.map((h) => h.id)).toEqual([a]);
    expect(after.filter((h) => h.id !== a).every((h) => h.updatedAt === before.find((b) => b.id === h.id)!.updatedAt)).toBe(true);
  });
});
