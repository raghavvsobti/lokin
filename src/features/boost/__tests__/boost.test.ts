import { useTestClock } from '../../../../test/clock';
import { atMin, minOf } from '@/lib/time';

import { another, boostsOn, LINES, planBoosts } from '../logic';

const CFG = { on: true, perDay: 3, start: 540, end: 1260 };

describe('daily boost', () => {
  beforeEach(() => useTestClock('2026-12-13T08:00:00', 'Asia/Dubai'));

  it('GROW-Boost-01 three a day land in three separate parts of 9 am to 9 pm, each with its own line', () => {
    const b = boostsOn(CFG, '2026-12-13');
    expect(b).toHaveLength(3);
    const mins = b.map((x) => minOf(x.at));
    expect(mins[0]).toBeGreaterThanOrEqual(540); expect(mins[0]).toBeLessThan(780);
    expect(mins[1]).toBeGreaterThanOrEqual(780); expect(mins[1]).toBeLessThan(1020);
    expect(mins[2]).toBeGreaterThanOrEqual(1020); expect(mins[2]).toBeLessThanOrEqual(1260);
    expect(new Set(b.map((x) => x.line)).size).toBe(3);
  });

  it('GROW-Boost-02 the same day always draws the same times and lines, and days differ', () => {
    expect(boostsOn(CFG, '2026-12-13')).toEqual(boostsOn(CFG, '2026-12-13'));
    expect(boostsOn(CFG, '2026-12-13').map((b) => b.line)).not.toEqual(boostsOn(CFG, '2026-12-14').map((b) => b.line));
  });

  it('GROW-Boost-03 only future times are planned, through tomorrow; off plans nothing', () => {
    const at = atMin('2026-12-13', 1200);
    const plan = planBoosts(CFG, at);
    expect(plan.every((b) => b.at > at)).toBe(true);
    expect(plan.filter((b) => b.day === '2026-12-14')).toHaveLength(3);
    expect(planBoosts({ ...CFG, on: false }, at)).toEqual([]);
    expect(planBoosts({ ...CFG, end: 500 }, at)).toEqual([]);
  });

  it('GROW-Boost-04 Another one never repeats the line on screen', () => {
    for (let i = 0; i < 50; i++) expect(another(7, i)).not.toBe(7);
    expect(LINES.every((l) => l.length <= 70)).toBe(true);
  });

  it('GROW-Boost-05 sixty original lines: all different, 70 characters or fewer, no dashes, no emoji, no attributions', () => {
    expect(LINES).toHaveLength(60);
    expect(new Set(LINES).size).toBe(60);
    for (const l of LINES) {
      expect(l.length).toBeLessThanOrEqual(70);
      expect(l).not.toMatch(/[\u2013\u2014]|--| - /);
      expect(l).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(l).not.toMatch(/^["\u201c]|\u2014/);
      expect(l.trim()).toBe(l);
    }
  });
});
