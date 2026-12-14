import { addDays, dayKey } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { closeDays, dayState, habitBest, habitStreak, mainBest, mainStreak, monthScore, nextMilestone, replay, shouldCelebrate, todayLine } from '../streak';
import type { Modes } from '../types';
import { makeData, makeHabit, range, settled, TODAY, ticksFor, WEEKDAYS_ONLY } from './helpers';

const NONE: Modes = {};
const d = (o: number) => addDays(TODAY, o);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
});

describe('habit streak', () => {
  it('TODAY-Streak-01 counts today and stops at the first missed scheduled day', () => {
    const h = makeHabit();
    const data = makeData({ habits: [h], ticks: ticksFor(h.id, [0, -2, -3, -4]) });
    expect(habitStreak(data, h, NONE, TODAY)).toBe(1);
  });

  it('TODAY-Streak-02 an unticked today does not end the run', () => {
    const h = makeHabit();
    const data = makeData({ habits: [h], ticks: ticksFor(h.id, [-1, -2, -3]) });
    expect(habitStreak(data, h, NONE, TODAY)).toBe(3);
  });

  it('TODAY-Streak-03 a Monday to Friday habit skips the weekend', () => {
    // 2026-12-10 is a Thursday. Use Monday 2026-12-14 as today, Friday 12-11 and Monday itself ticked.
    const h = makeHabit({ days: WEEKDAYS_ONLY });
    const data = makeData({ habits: [h], ticks: [...ticksFor(h.id, [1, 4])] });
    expect(habitStreak(data, h, NONE, '2026-12-14')).toBe(2);
  });

  it('TODAY-Streak-04 a tick on a day the habit does not schedule still adds one', () => {
    const h = makeHabit({ days: WEEKDAYS_ONLY });
    // Sunday 2026-12-13 ticked, Friday 12-11 ticked, today Monday 12-14.
    const data = makeData({ habits: [h], ticks: ticksFor(h.id, [1, 3, 4]) });
    expect(habitStreak(data, h, NONE, '2026-12-14')).toBe(3);
  });

  it('TODAY-Streak-05 a day a mode pauses is skipped, not a break', () => {
    const h = makeHabit({ pauseIn: ['Sick'] });
    const modes: Modes = { [d(-2)]: 'Sick', [d(-3)]: 'Sick' };
    const data = makeData({ habits: [h], ticks: ticksFor(h.id, [-1, -4, -5]) });
    expect(habitStreak(data, h, modes, TODAY)).toBe(3);
  });

  it('TODAY-Streak-28 a habit made today never counts earlier days as missed', () => {
    const h = makeHabit({ activeFrom: TODAY, flameFrom: TODAY });
    const data = makeData({ habits: [h] });
    expect(habitStreak(data, h, NONE, TODAY)).toBe(0);
    expect(habitStreak(makeData({ habits: [h], ticks: ticksFor(h.id, [0]) }), h, NONE, TODAY)).toBe(1);
  });

  it('TODAY-Streak-21 best comes from the history, so a mis-tap that is taken back leaves it where it was', () => {
    const h = makeHabit({ activeFrom: d(-20) });
    const base = makeData({ habits: [h], ticks: ticksFor(h.id, range(-1, -6)) });
    const withTap = makeData({ habits: [h], ticks: [...base.ticks, ...ticksFor(h.id, [0])] });
    expect(habitBest(withTap, h, NONE, TODAY)).toBe(7);
    expect(habitBest(base, h, NONE, TODAY)).toBe(6);
  });
});

describe('day state', () => {
  const five = () => ['a', 'b', 'c', 'd', 'e'].map((id) => makeHabit({ id }));

  it('TODAY-Streak-06 target 3 of 5 planned, 3 done is lit', () => {
    const habits = five();
    const data = makeData({ habits, target: 3, ticks: ticksFor('a', [0]).concat(ticksFor('b', [0]), ticksFor('c', [0])) });
    expect(dayState(data, TODAY, NONE)).toBe('lit');
  });

  it('TODAY-Streak-07 target 3 with only 2 planned needs 2', () => {
    const habits = [makeHabit({ id: 'a' }), makeHabit({ id: 'b' })];
    const data = makeData({ habits, target: 3, ticks: [...ticksFor('a', [0]), ...ticksFor('b', [0])] });
    expect(dayState(data, TODAY, NONE)).toBe('lit');
  });

  it('TODAY-Streak-08 target all with nothing planned is a rest day', () => {
    expect(dayState(makeData({ target: 'all' }), TODAY, NONE)).toBe('rest');
  });

  it('TODAY-Streak-12 a habit made on an already lit day does not unlight it', () => {
    const a = makeHabit({ id: 'a' });
    const late = makeHabit({ id: 'late', activeFrom: TODAY, flameFrom: d(1) });
    const data = makeData({ habits: [a, late], target: 'all', ticks: ticksFor('a', [0]) });
    expect(dayState(data, TODAY, NONE)).toBe('lit');
  });
});

describe('main streak and closed days', () => {
  const week = () => {
    const a = makeHabit({ id: 'a', activeFrom: d(-30) });
    return { a, data: makeData({ habits: [a], target: 1, ticks: ticksFor('a', range(-1, -10)) }) };
  };

  it('TODAY-Streak-09 a Sick week holds the number: no increment, no break', () => {
    const a = makeHabit({ id: 'a', activeFrom: d(-30), pauseIn: ['Sick'] });
    const modes: Modes = {};
    for (const o of range(-1, -7)) modes[d(o)] = 'Sick';
    const data = settled(makeData({ habits: [a], target: 1, ticks: ticksFor('a', range(-8, -12)) }), modes);
    expect(mainStreak(data, modes, TODAY).n).toBe(5);
    expect(mainStreak({ ...data, ticks: [...data.ticks, ...ticksFor('a', [0])] }, modes, TODAY).n).toBe(6);
  });

  it('TODAY-Streak-10 closed days stay as they were when a habit is deleted', () => {
    const { a, data } = week();
    const closed = settled(data);
    const before = mainStreak(closed, NONE, TODAY).n;
    expect(before).toBe(10);
    expect(mainStreak({ ...closed, habits: closed.habits.filter((h) => h.id !== a.id) }, NONE, TODAY).n).toBe(before);
  });

  it('TODAY-Streak-11 closed days stay as they were when the target changes, today uses the new one', () => {
    const a = makeHabit({ id: 'a', activeFrom: d(-30) });
    const b = makeHabit({ id: 'b', activeFrom: d(-30) });
    const closed = settled(makeData({ habits: [a, b], target: 1, ticks: ticksFor('a', range(-1, -5)) }));
    const all = { ...closed, target: 'all' as const };
    expect(mainStreak(all, NONE, TODAY).n).toBe(5);
    expect(dayState(all, TODAY, NONE)).toBe('open');
  });

  it('a habit edited after the day closed leaves that day alone', () => {
    const { a, data } = week();
    const closed = settled(data);
    const edited = { ...closed, habits: [{ ...a, days: [false, false, false, false, false, false, false] }] };
    expect(mainStreak(edited, NONE, TODAY).n).toBe(10);
  });
});

describe('freezes', () => {
  /** A closed history: `lit` lit days then `gap` missed days, ending yesterday. */
  const run = (lit: number, gap: number) => {
    const a = makeHabit({ id: 'a', activeFrom: d(-(lit + gap + 1)) });
    return settled(makeData({ habits: [a], target: 1, ticks: ticksFor('a', range(-(gap + 1), -(gap + lit))) }));
  };

  it('TODAY-Streak-13 seven lit days earn one freeze', () => {
    const r = replay(run(7, 0).snapshots);
    expect(r.freezes).toBe(1);
    expect(r.litRun).toBe(7);
  });

  it('TODAY-Streak-14 freezes stop at two', () => {
    expect(replay(run(21, 0).snapshots).freezes).toBe(2);
  });

  it('TODAY-Streak-15 one freeze saves one missed day and the streak goes on', () => {
    const data = run(7, 1);
    const r = replay(data.snapshots);
    expect(r.frozen).toEqual([d(-1)]);
    expect(r.freezes).toBe(0);
    expect(mainStreak(data, NONE, TODAY).n).toBe(7);
  });

  it('TODAY-Streak-16 one freeze does not stretch over two missed days: none is spent, streak 0, best kept', () => {
    const data = run(7, 2);
    const r = replay(data.snapshots);
    expect(r.frozen).toEqual([]);
    expect(r.freezes).toBe(1);
    expect(mainStreak(data, NONE, TODAY).n).toBe(0);
    expect(mainBest(data, NONE, TODAY)).toBe(7);
  });

  it('TODAY-Streak-17 two freezes save two missed days', () => {
    const data = run(14, 2);
    const r = replay(data.snapshots);
    expect(r.frozen).toHaveLength(2);
    expect(r.freezes).toBe(0);
    expect(mainStreak(data, NONE, TODAY).n).toBe(14);
  });

  it('TODAY-Streak-18 ticking a frozen day makes it lit and gives the freeze back', () => {
    const data = run(7, 1);
    expect(replay(data.snapshots).freezes).toBe(0);
    const a = data.habits[0];
    const fixed = settled(makeData({ habits: [a], target: 1, ticks: [...data.ticks, ...ticksFor('a', [-1])] }));
    const r = replay(fixed.snapshots);
    expect(r.frozen).toEqual([]);
    expect(r.freezes).toBe(1);
    expect(mainStreak(fixed, NONE, TODAY).n).toBe(8);
  });

  it('a freeze is never spent before the first lit day', () => {
    const a = makeHabit({ id: 'a', activeFrom: d(-10) });
    const data = settled(makeData({ habits: [a], target: 1 }));
    expect(replay(data.snapshots).frozen).toEqual([]);
  });

  it('running replay again gives the same answer', () => {
    const data = run(14, 2);
    expect(replay([...data.snapshots])).toEqual(replay([...data.snapshots].reverse()));
  });
});

describe('closing days', () => {
  it('TODAY-Streak-19 a clock that moves back changes nothing', () => {
    const a = makeHabit({ id: 'a', activeFrom: d(-10) });
    const first = settled(makeData({ habits: [a], target: 1, ticks: ticksFor('a', range(-1, -5)) }));
    expect(first.settledThrough).toBe(d(-1));
    expect(closeDays({ ...first, settledThrough: first.settledThrough }, NONE, d(-3), 1)).toBeNull();
  });

  it('TODAY-Streak-20 40 days away with no freezes: one pass, streak 0, nothing to do the second time', () => {
    const a = makeHabit({ id: 'a', activeFrom: d(-50) });
    const base = makeData({ habits: [a], target: 1, settledThrough: d(-41), ticks: ticksFor('a', range(-41, -45)) });
    const r = closeDays(base, NONE, TODAY, 1)!;
    expect(r.snapshots.filter((s) => s.day > d(-41))).toHaveLength(40);
    const next = { ...base, ...r };
    expect(mainStreak(next, NONE, TODAY).n).toBe(0);
    expect(closeDays(next, NONE, TODAY, 1)).toBeNull();
  });
});

describe('milestones', () => {
  it('TODAY-Streak-22 a milestone already celebrated for this run does not fire again', () => {
    const celebrations = [{ id: 'c', createdAt: 0, updatedAt: 0, deletedAt: null, scope: 'a', runStart: d(-6), n: 7, shownAt: 5 }];
    expect(shouldCelebrate({ celebrations }, 'a', d(-6), 7)).toBe(false);
    expect(shouldCelebrate({ celebrations }, 'a', d(-6), 14)).toBe(true);
    expect(shouldCelebrate({ celebrations: [] }, 'a', d(-6), 7)).toBe(true);
    expect(shouldCelebrate({ celebrations: [] }, 'a', d(-6), 8)).toBe(false);
  });

  it('TODAY-Streak-25 after 365 the next milestone is the next multiple of 365', () => {
    expect(nextMilestone(6)).toBe(7);
    expect(nextMilestone(365)).toBe(730);
    expect(nextMilestone(366)).toBe(730);
    expect(nextMilestone(730)).toBe(1095);
  });
});

describe('calendar arithmetic', () => {
  it('TODAY-Streak-26 DST days are one day wide', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29');
    expect(dayKey(Date.UTC(2027, 2, 28, 12), 'Europe/Berlin')).toBe('2027-03-28');
  });

  it('TODAY-Streak-27 2028-02-29 exists', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('month score', () => {
  it('TODAY-Habit-01 a habit made today has no month score yet', () => {
    const h = makeHabit({ activeFrom: TODAY, flameFrom: TODAY });
    const s = monthScore(makeData({ habits: [h] }), h, NONE, TODAY);
    expect(s.planned).toBe(0);
    expect(s.pct).toBeNull();
  });

  it('counts ticked and planned days so far this month', () => {
    const h = makeHabit({ activeFrom: '2026-12-01' });
    const data = makeData({ habits: [h], ticks: ticksFor(h.id, [-1, -2, -3, -5]) });
    const s = monthScore(data, h, NONE, TODAY);
    expect(s).toEqual({ planned: 9, done: 4, pct: 44 });
  });

  it('TODAY-Streak-40 the streak page says what today still needs: more habits, lit, or a rest day', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => makeHabit({ id, name: id, short: id }));
    const base = { habits: [a!, b!, c!], target: 3 as const };
    expect(todayLine(makeData({ ...base, ticks: ticksFor('a', [0]) }), NONE, TODAY)).toBe('2 more habits light today.');
    expect(todayLine(makeData({ ...base, ticks: [...ticksFor('a', [0]), ...ticksFor('b', [0])] }), NONE, TODAY)).toBe('1 more habit lights today.');
    expect(todayLine(makeData({ ...base, ticks: ['a', 'b', 'c'].flatMap((id) => ticksFor(id, [0])) }), NONE, TODAY)).toBe('Lit today. Come back tomorrow.');
    expect(todayLine(makeData({ habits: [], target: 3 }), NONE, TODAY)).toBe('Rest day. Your streak holds.');
  });
});
