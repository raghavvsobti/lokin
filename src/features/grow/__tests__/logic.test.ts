import { create } from '@/lib/record';
import { useTestClock } from '../../../../test/clock';
import { hoursLabel, hoursOf, learnState, progressOf, skillError, skillStreak, skillsLine, todaysPick, type PracticeLog, type Topic } from '../logic';

const log = (skillId: string, day: string, minutes: number) => create<PracticeLog>({ skillId, day, minutes, note: '' });
const topic = (title: string, sort: number, learnedOn: string | null = null) =>
  create<Topic>({ title, mins: 5, link: null, note: '', learnedOn, learnedAt: null, sort });

describe('GROW skill progress', () => {
  it('GROW-Grow-03 a target of 0 is rejected and progress is 0, never NaN', () => {
    expect(skillError('Guitar', 0)).toMatch(/at least 1 hour/);
    expect(skillError('Guitar', Number.NaN)).not.toBeNull();
    const p = progressOf(5, 0);
    expect(p.pct).toBe(0);
    expect(Number.isNaN(p.pct)).toBe(false);
  });

  it('GROW-Grow-04 25 of 20 hours caps at 100 percent and reads Done', () => {
    expect(progressOf(25, 20)).toMatchObject({ pct: 100, done: true, label: 'Done' });
  });

  it('GROW-Grow-05 45 minutes reads 0.8 of 20 hours and sums to 0.75', () => {
    const logs = [log('g', '2026-12-10', 45)];
    expect(hoursOf(logs, 'g')).toBeCloseTo(0.75);
    expect(progressOf(hoursOf(logs, 'g'), 20).label).toBe('0.8 of 20 hours');
  });

  it('GROW-Grow-05 hours under 10 show one decimal and above show none', () => {
    expect(hoursLabel(9.94)).toBe('9.9');
    expect(hoursLabel(12.4)).toBe('12');
    expect(hoursLabel(2)).toBe('2');
  });

  it('GROW-Grow-06 a soft deleted log no longer counts', () => {
    const l = { ...log('g', '2026-12-10', 60), deletedAt: 1 };
    expect(hoursOf([l], 'g')).toBe(0);
  });

  it('GROW-Grow-07 logs on D, D-1 and D-3 give a streak of 2 and a best of 2', () => {
    const logs = [log('g', '2026-12-10', 30), log('g', '2026-12-09', 30), log('g', '2026-12-07', 30)];
    expect(skillStreak(logs, 'g', '2026-12-10')).toEqual({ streak: 2, best: 2 });
  });

  it('GROW-Grow-07 a missed day returns the streak to 0 but keeps the best', () => {
    const logs = [log('g', '2026-12-07', 30), log('g', '2026-12-06', 30), log('g', '2026-12-05', 30)];
    expect(skillStreak(logs, 'g', '2026-12-10')).toEqual({ streak: 0, best: 3 });
  });
});

describe('GROW learn today', () => {
  it('GROW-Grow-11 the pick is the first topic not learned, or the one learned today', () => {
    const a = topic('A', 0);
    const b = topic('B', 1);
    expect(todaysPick([a, b], '2026-12-10')?.title).toBe('A');
    expect(todaysPick([{ ...a, learnedOn: '2026-12-10' }, b], '2026-12-10')?.title).toBe('A');
    expect(todaysPick([{ ...a, learnedOn: '2026-12-09' }, b], '2026-12-10')?.title).toBe('B');
  });

  it('GROW-Grow-13 an empty list and a cleared list are different states', () => {
    expect(learnState([], '2026-12-10')).toBe('empty');
    expect(learnState([topic('A', 0, '2026-12-01')], '2026-12-10')).toBe('cleared');
    expect(learnState([topic('A', 0), topic('B', 1, '2026-12-01')], '2026-12-10')).toBe('pick');
    expect(learnState([topic('A', 0, '2026-12-10')], '2026-12-10')).toBe('done');
  });

  it('GROW-Grow-16 the Brain row has zero, singular and plural forms', () => {
    expect([0, 1, 3].map(skillsLine)).toEqual(['No skills', '1 skill', '3 skills']);
  });

  it('GROW-Grow-18 the pick recomputes when the day changes', () => {
    const a = topic('A', 0, '2026-12-10');
    const b = topic('B', 1);
    useTestClock('2026-12-10T23:59');
    expect(todaysPick([a, b], '2026-12-10')?.title).toBe('A');
    expect(todaysPick([a, b], '2026-12-11')?.title).toBe('B');
  });
});
