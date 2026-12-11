import { registry } from '@/lib/registry';
import { addDays } from '@/lib/time';
import { useToday } from '@/features/today/store';
import { useTestClock } from '../../../../test/clock';
import { skipHabit, tickHabit, unskipHabit } from '../actions';
import { migrateHabitsSkips } from '../legacy';
import { useHabits } from '../store';
import { dayInfo, habitCell, habitRun, isSkipped, mainStreak } from '../streak';
import { TODAY } from './helpers';

const d = (o: number) => addDays(TODAY, o);
const modes = () => useToday.getState().modeDays;
const NEW = { short: 'Gym', time: 420, days: [true, true, true, true, true, true, true], pauseIn: [] as never[], counts: true, icon: 'Dumbbell' as const };

function habit(name: string, ticked: number[]) {
  const id = useHabits.getState().add({ ...NEW, name, short: name });
  useHabits.setState((x) => ({ settledThrough: '', habits: x.habits.map((h) => (h.id === id ? { ...h, activeFrom: d(-40), flameFrom: d(-40) } : h)) }));
  for (const o of ticked) useHabits.getState().tick(id, d(o), true, 'backfill');
  return id;
}

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState({ ...useHabits.getState(), habits: [], ticks: [], snapshots: [], skips: [], celebrations: [], settledThrough: '' });
});

describe('habit skip', () => {
  it('TODAY-Skip-01 a skipped habit is skipped today and not on other days', () => {
    const id = habit('Gym', [-1]);
    skipHabit(id);
    expect(isSkipped(useHabits.getState(), id, TODAY)).toBe(true);
    expect(isSkipped(useHabits.getState(), id, d(-1))).toBe(false);
  });

  it('TODAY-Skip-02 a skip keeps the habit run alive after the day closes', () => {
    const id = habit('Gym', [-3, -2, -1]);
    skipHabit(id);
    const s = useHabits.getState();
    expect(habitRun(s, s.habits[0], modes(), d(1)).n).toBe(3);
    useHabits.getState().settle();
    useTestClock('2026-12-11T09:00');
    useHabits.getState().settle();
    const t = useHabits.getState();
    expect(habitRun(t, t.habits[0], modes(), d(1)).n).toBe(3);
    expect(tickHabit(id, d(1), false)?.on).toBe(true);
    const u = useHabits.getState();
    expect(habitRun(u, u.habits[0], modes(), d(1)).n).toBe(4);
  });

  it('TODAY-Skip-03 without the skip the same gap breaks the run', () => {
    const id = habit('Gym', [-3, -2, -1]);
    useHabits.getState().settle();
    useTestClock('2026-12-11T09:00');
    useHabits.getState().settle();
    const t = useHabits.getState();
    expect(habitRun(t, t.habits.find((h) => h.id === id)!, modes(), d(1)).n).toBe(0);
  });

  it('TODAY-Skip-04 a skipped habit leaves the day plan, so it is not needed for the main flame', () => {
    const a = habit('A', [-1]);
    habit('B', [-1]);
    useHabits.getState().setTarget('all');
    expect(dayInfo(useHabits.getState(), TODAY, modes()).needed).toBe(2);
    skipHabit(a);
    const i = dayInfo(useHabits.getState(), TODAY, modes());
    expect(i.planned).not.toContain(a);
    expect(i.needed).toBe(1);
  });

  it('TODAY-Skip-05 the main streak holds over a skipped day', () => {
    const id = habit('Gym', [-3, -2, -1]);
    useHabits.getState().setTarget('all');
    skipHabit(id);
    useHabits.getState().settle();
    useTestClock('2026-12-11T09:00');
    useHabits.getState().settle();
    expect(mainStreak(useHabits.getState(), modes(), d(1)).n).toBeGreaterThanOrEqual(3);
  });

  it('TODAY-Skip-06 unskip puts the habit back the same day', () => {
    const id = habit('Gym', []);
    skipHabit(id);
    unskipHabit(id);
    expect(isSkipped(useHabits.getState(), id, TODAY)).toBe(false);
    expect(dayInfo(useHabits.getState(), TODAY, modes()).planned).toContain(id);
  });

  it('TODAY-Skip-07 skipping twice makes one record', () => {
    const id = habit('Gym', []);
    skipHabit(id);
    skipHabit(id);
    expect(useHabits.getState().skips.filter((s) => s.deletedAt === null)).toHaveLength(1);
  });

  it('TODAY-Skip-08 ticking a skipped habit takes the skip back', () => {
    const id = habit('Gym', []);
    skipHabit(id);
    tickHabit(id, TODAY, false);
    expect(isSkipped(useHabits.getState(), id, TODAY)).toBe(false);
  });

  it('TODAY-Skip-09 a habit already done today cannot be skipped', () => {
    const id = habit('Gym', [0]);
    skipHabit(id);
    expect(isSkipped(useHabits.getState(), id, TODAY)).toBe(false);
  });

  it('TODAY-Skip-10 the calendar cell says skipped, not missed', () => {
    const id = habit('Gym', []);
    skipHabit(id);
    const s = useHabits.getState();
    expect(habitCell(s, s.habits[0], TODAY, modes(), TODAY)).toEqual({ fill: false, missed: false, label: 'skipped' });
    expect(id).toBeTruthy();
  });

  it('TODAY-Skip-11 version 3 adds an empty skips list and keeps the rest', () => {
    const out = migrateHabitsSkips({ habits: [1], target: 3 } as never) as unknown as { skips: unknown[]; habits: unknown[] };
    expect(out.skips).toEqual([]);
    expect(out.habits).toEqual([1]);
    const kept = migrateHabitsSkips({ skips: [{ id: 'x' }] } as never) as unknown as { skips: unknown[] };
    expect(kept.skips).toHaveLength(1);
  });
});
