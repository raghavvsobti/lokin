import { useTestClock } from '../../../../test/clock';
import { parseNudgeText } from '../migrate';
import { goalDone, onPace, pagesPerDay, parseTarget, percent } from '../progress';
import { empty, useGoals } from '../store';

useTestClock('2026-12-10T09:00');
beforeEach(() => useGoals.setState(empty()));
const base = { name: 'Run 10 km', area: 'Body' as const, unit: 'km', target: 10, progress: { mode: 'manual' as const }, dueDay: null, nextStep: '', nudge: null };

describe('goals', () => {
  it('LEARN-Goals-01 a fresh store has no goals', () => expect(empty().goals).toEqual([]));
  it('LEARN-Goals-02 logging adds to a manual goal and undo takes it back', () => {
    const g = useGoals.getState().addGoal(base);
    const row = useGoals.getState().log(g.id, 3)!;
    expect(goalDone(g, useGoals.getState().logs, undefined, undefined, '2026-12-10').done).toBe(3);
    useGoals.getState().undoLog(row.id);
    expect(goalDone(g, useGoals.getState().logs, undefined, undefined, '2026-12-10').done).toBe(0);
  });
  it('LEARN-Goals-03 a habit goal counts days ticked since it began', () => {
    const habits = { habits: [{ id: 'h', name: 'Pooja', deletedAt: null }], ticks: [{ habitId: 'h', day: '2026-12-08', deletedAt: null }, { habitId: 'h', day: '2026-12-09', deletedAt: null }, { habitId: 'h', day: '2026-12-01', deletedAt: null }] };
    const g = useGoals.getState().addGoal({ ...base, progress: { mode: 'habit', habitId: 'h', habitName: 'Pooja', since: '2026-12-05' } });
    expect(goalDone(g, [], habits, undefined, '2026-12-10')).toEqual({ done: 2, from: 'From Pooja' });
  });
  it('LEARN-Goals-04 on pace compares share done with share of time gone', () => {
    const g = { startDay: '2026-12-01', dueDay: '2026-12-11', target: 10 } as never;
    expect(onPace(g, 5, '2026-12-06')).toBe(true);
    expect(onPace(g, 2, '2026-12-06')).toBe(false);
  });
  it('LEARN-Goals-05 percent is clamped to 0 to 100', () => {
    expect(percent(15, 10)).toBe(100);
    expect(percent(-1, 10)).toBe(0);
  });
  it('LEARN-GoalAdd-01 a target accepts a locale decimal', () => {
    expect(parseTarget('2,5')).toBe(2.5);
    expect(parseTarget('abc')).toBeNull();
  });
  it('LEARN-GoalAdd-02 pages per day rounds up', () => expect(pagesPerDay(100, '2026-12-14', '2026-12-10')).toBe(25));
  it('LEARN-Goals-06 an old nudge text becomes a time and days', () => {
    expect(parseNudgeText('Every day at 6:15 am')?.min).toBe(375);
    expect(parseNudgeText('nonsense')).toBeNull();
  });
});
