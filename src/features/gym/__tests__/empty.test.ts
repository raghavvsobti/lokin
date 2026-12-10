import { weekStats } from '../logic';
import { empty, planDay } from '../store';

describe('gym empty plan', () => {
  it('GLOW-GymPlan-E01 every weekday of an empty plan reads as a rest day', () => {
    const { days } = empty();
    for (let i = 0; i < 7; i++) expect(planDay(days, i)).toEqual({ type: 'Rest', exercises: [] });
  });
  it('GLOW-GymPlan-E02 week stats on an empty plan and empty log do not throw', () => {
    expect(() => weekStats([], empty().days, '2026-12-10')).not.toThrow();
  });
});

describe('planDay identity', () => {
  it('GLOW-GymPlan-E03 returns the same rest object each call so store selectors stay stable', () => {
    expect(planDay([], 2)).toBe(planDay([], 2));
  });
});
