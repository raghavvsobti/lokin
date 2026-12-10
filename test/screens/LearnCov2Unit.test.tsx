import fs from 'node:fs';
import path from 'node:path';

import '@/features/goals/selectors';
import '@/features/reading/selectors';
import '@/features/screentime/selectors';
import { compute, candidates, type PeriodStats } from '@/features/recap/compute';
import { gather, habitWindow } from '@/features/recap/gather';
import { missedRecap } from '@/features/recap/launch';
import { closePeriods, closedWindows } from '@/features/recap/snapshot';
import { useRecap, empty as recapEmpty, type RecapSnapshot } from '@/features/recap/store';
import { lastMonth, rangeText, weekEndingOn } from '@/features/recap/windows';
import { goalDone, onPace, pagesPerDay, parseTarget, sectionOf } from '@/features/goals/progress';
import { useGoals, empty as goalsEmpty, type NewGoal } from '@/features/goals/store';
import { useHabits } from '@/features/habits/store';
import { makeData, makeHabit, ticksFor } from '@/features/habits/__tests__/helpers';
import { finishedInYear, useReading, empty as readingEmpty, type Book } from '@/features/reading/store';
import { useScreenTime, empty as screenEmpty } from '@/features/screentime/store';
import { migrateAlarmsV1, v1Seed } from '@/features/alarms/legacy';
import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { stat } from '@/lib/stats';
import { atMin, dayKey, eachDay } from '@/lib/time';
import { useTestClock } from '../clock';
import { setLocale } from '../mocks';

/** Unit rows for Goals, GoalAdd, Reading, ScreenTime and the Report engine. */

const manual: NewGoal = { name: 'Run 10 km', area: 'Body', unit: 'km', target: 10, progress: { mode: 'manual' }, dueDay: null, nextStep: '', nudge: null };

const stats = (o: Partial<PeriodStats> = {}): PeriodStats => ({
  period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', days: 7, habitExpected: 100, habitDone: 91, activeDays: 6,
  habitMisses: [], gymSessions: null, pagesRead: null, journalPages: null, ...o,
});
const miss = (name: string, missed: number, expected: number) => ({ id: name.toLowerCase(), name, missed, expected });

beforeEach(async () => {
  await registry.whenHydrated();
  useGoals.setState(goalsEmpty());
  useReading.setState(readingEmpty());
  useRecap.setState({ ...recapEmpty(), firstRunAt: 1 });
  useHabits.setState(makeData());
  useTestClock('2026-12-10T10:00');
});

describe('Goals', () => {
  it('LEARN-Goals-07 a books goal counts the books finished this year', () => {
    for (let i = 0; i < 4; i++) {
      const b = useReading.getState().addBook({ title: `Book ${i}`, pages: 100, finishByDay: null, nudgeMin: null });
      useReading.getState().finish(b.id);
    }
    const g = useGoals.getState().addGoal({ ...manual, name: 'Read 12 books', unit: '', target: 12, progress: { mode: 'books' } });
    expect(goalDone(g, [], undefined, useReading.getState(), '2026-12-10')).toEqual({ done: 4, from: 'From Reading era' });
  });
  it('LEARN-Goals-09 half the time gone with 20 percent done is behind pace, and ahead is on pace', () => {
    const g = { startDay: '2026-12-01', dueDay: '2026-12-11', target: 10 };
    expect(onPace(g, 2, '2026-12-06')).toBe(false);
    expect(onPace(g, 6, '2026-12-06')).toBe(true);
  });
  it('LEARN-Goals-11 goalsActive counts goals that are not done and not deleted', () => {
    useGoals.getState().addGoal({ ...manual, name: 'A' });
    useGoals.getState().addGoal({ ...manual, name: 'B' });
    const done = useGoals.getState().addGoal({ ...manual, name: 'C' });
    useGoals.getState().setCompleted(done.id, Date.now());
    const gone = useGoals.getState().addGoal({ ...manual, name: 'D' });
    useGoals.getState().removeGoal(gone.id);
    expect(stat('goals.activeCount', undefined, Date.now())).toBe(2);
  });
  it('LEARN-Goals-15 a goal done 95 days ago is archived and 89 days ago is still in Done', () => {
    const g = useGoals.getState().addGoal({ ...manual });
    const at = (daysAgo: number) => Date.now() - daysAgo * 86_400_000;
    expect(sectionOf({ ...g, completedAt: at(95) }, 10, '2026-12-10', (m) => dayKey(m))).toBe('Archived');
    expect(sectionOf({ ...g, completedAt: at(89) }, 10, '2026-12-10', (m) => dayKey(m))).toBe('Done');
  });
});

describe('GoalAdd', () => {
  it('LEARN-GoalAdd-07 90 pages left by a day 10 days away is 9 pages a day', () => {
    expect(pagesPerDay(90, '2026-12-20', '2026-12-10')).toBe(9);
    expect(pagesPerDay(91, '2026-12-20', '2026-12-10')).toBe(10);
  });
  it('LEARN-GoalAdd-15 in a German locale "2,5" is 2.5 and "1.234,5" is 1234.5', () => {
    setLocale({ languageTag: 'de-DE', regionCode: 'DE' });
    expect(parseTarget('2,5')).toBe(2.5);
    expect(parseTarget('1.234,5')).toBe(1234.5);
    expect(parseTarget('2,555')).toBe(2.56);
  });
});

describe('Reading', () => {
  it('LEARN-Reading-08 100 pages left to finish in 10 days is 10 pages a day', () => {
    expect(pagesPerDay(100, '2026-12-20', '2026-12-10')).toBe(10);
  });
  it('LEARN-Reading-09 a book finished 2025-12-31 is not this year and one finished 2026-01-01 is', () => {
    const base = { title: 't', pages: 10, page: 10, status: 'done' as const, startedDay: null, finishByDay: null, nudge: null, note: '' };
    const books: Book[] = [
      create<Book>({ ...base, finishedDay: '2025-12-31' }, 0),
      create<Book>({ ...base, finishedDay: '2026-01-01' }, 0),
    ];
    expect(finishedInYear(books, '2026-12-10')).toBe(1);
    useReading.setState({ books });
    expect(stat('reading.booksThisYear', undefined, Date.now())).toBe(1);
  });
});

describe('ScreenTime', () => {
  it('LEARN-ScreenTime-05 with no usage the recap has no screen time number anywhere', () => {
    useScreenTime.setState(screenEmpty());
    expect(stat('screentime.avgPerDay', 7, Date.now())).toBeNull();
    const s = gather(weekEndingOn('2026-12-06'), Date.now());
    expect(JSON.stringify(s)).not.toMatch(/screen/i);
    const c = compute({ ...s, activeDays: 6, habitExpected: 10, habitDone: 9 });
    expect(JSON.stringify(c)).not.toMatch(/screen/i);
    expect(c.tiles.map((t) => t.t)).not.toContain('screen a day');
  });
});

describe('Report windows', () => {
  it('LEARN-Report-05 a month delivered on 1 December covers 1 to 30 November', () => {
    const at = atMin('2026-12-01', 9 * 60 + 5);
    const m = closedWindows(at, { weeklyMin: 1200, monthlyMin: 540 }).find((x) => x.w.period === 'Month')!;
    expect([m.w.startDay, m.w.endDay]).toEqual(['2026-11-01', '2026-11-30']);
    expect(m.scheduledFor).toBe(atMin('2026-12-01', 540));
    expect(rangeText(m.w)).toBe('1 to 30 November');
  });
  it('LEARN-Report-06 February in a leap year is a 29 day window', () => {
    const w = lastMonth('2028-03-01');
    expect(w.endDay).toBe('2028-02-29');
    expect(eachDay({ from: w.startDay, to: w.endDay })).toHaveLength(29);
    expect(eachDay({ from: lastMonth('2027-03-01').startDay, to: lastMonth('2027-03-01').endDay })).toHaveLength(28);
    expect(gather(w, atMin('2028-03-01', 600)).days).toBe(29);
  });
  it('LEARN-Report-75 a week that crosses new year reads "28 Dec 2026 to 3 Jan 2027"', () => {
    expect(rangeText(weekEndingOn('2027-01-03'))).toBe('28 Dec 2026 to 3 Jan 2027');
  });
});

describe('Report numbers come from the data', () => {
  const weekA = weekEndingOn('2026-12-06');
  const weekB = weekEndingOn('2026-11-29');
  const withTicks = (offsets: number[]) => useHabits.setState(makeData({ habits: [makeHabit({ id: 'pooja', name: 'Pooja' })], ticks: ticksFor('pooja', offsets) }));

  it('LEARN-Report-07 two different weeks of habit data give two different recaps', () => {
    withTicks([-10, -9, -8, -7, -6, -5, -4, -16, -15, -14, -13]); // week A all seven days, week B four days
    const a = compute(gather(weekA, Date.now()));
    const b = compute(gather(weekB, Date.now()));
    expect(a.tiles[0]).toEqual({ n: '100%', t: 'habits' });
    expect(b.tiles[0]).toEqual({ n: '57%', t: 'habits' });
    expect(a.big).not.toBe(b.big);
    expect(a.care).not.toEqual(b.care);
  });
  it('LEARN-Report-08 the same data twice gives the same recap, field for field', () => {
    withTicks([-10, -9, -8, -6, -5]);
    expect(compute(gather(weekA, Date.now()))).toEqual(compute(gather(weekA, Date.now())));
  });
  it('LEARN-Report-73 a month over 10,000 habit ticks computes in under 50 ms', () => {
    jest.useRealTimers();
    const habits = Array.from({ length: 10 }, (_, i) => makeHabit({ id: `h${i}`, name: `Habit ${i}` }));
    const ticks = habits.flatMap((h) => Array.from({ length: 1000 }, (_, d) => ({ ...ticksFor(h.id, [0])[0]!, day: `${2024 + Math.floor(d / 365)}-${String(1 + Math.floor((d % 365) / 31) % 12).padStart(2, '0')}-${String(1 + (d % 28)).padStart(2, '0')}` })));
    expect(ticks).toHaveLength(10_000);
    const t0 = performance.now();
    const hw = habitWindow({ habits, ticks }, { startDay: '2026-11-01', endDay: '2026-11-30' });
    const c = compute({ ...stats({ period: 'Month', startDay: '2026-11-01', endDay: '2026-11-30', days: 30 }), habitExpected: hw.expected, habitDone: hw.done, habitMisses: hw.misses, activeDays: hw.activeDays });
    const ms = performance.now() - t0;
    expect(hw.expected).toBe(300);
    expect(c.title).toBe('November wrap');
    expect(ms).toBeLessThan(50);
  });
});

describe('Report headline, sub and tiles', () => {
  it('LEARN-Report-09 a 91 percent week with more lit days than the last 3 weeks is "Best week this month."', () => {
    expect(compute(stats({ litDays: 6, prevBestLit: 4 })).big).toBe('Best week this month.');
    expect(compute(stats({ litDays: 4, prevBestLit: 4 })).big).toBe('Locked in this week.');
  });
  it('LEARN-Report-16 with sleep, water and habits the tiles are habits, sleep, water, in that order', () => {
    const c = compute(stats({ sleep: { avgMin: 425, nights: 5, worst: null, prevAvgMin: null }, waterAvgMl: 2100, waterGoalMl: 2500, gymSessions: 4 }));
    expect(c.tiles).toEqual([{ n: '91%', t: 'habits' }, { n: '7h 5m', t: 'sleep' }, { n: '2.1 L', t: 'water' }]);
  });
  it('LEARN-Report-17 with only habits there is one tile and no empty ones', () => {
    expect(compute(stats()).tiles).toEqual([{ n: '91%', t: 'habits' }]);
  });
  it('LEARN-Report-18 in a German locale 2100 ml reads "2,1 L"', () => {
    setLocale({ languageTag: 'de-DE', regionCode: 'DE' });
    expect(compute(stats({ waterAvgMl: 2100, waterGoalMl: 2500 })).tiles.find((t) => t.t === 'water')!.n).toBe('2,1 L');
  });
});

describe('Report take care', () => {
  it('LEARN-Report-19 an Office habit missed 6 of 20 days is "Office habit slipped"', () => {
    const c = compute(stats({ habitMisses: [miss('Office habit', 6, 20)] }));
    expect(c.care[0]).toMatchObject({ t: 'Office habit slipped', s: 'Missed 6 of 20 days' });
  });
  it('LEARN-Report-27 a medicine missed 4 times on a notification says "Make it a full alarm", never to take the dose', () => {
    const c = compute(stats({ missedDoses: [{ med: 'Vitamin D', n: 4, style: 'Notification' }] }));
    expect(c.care[0]).toMatchObject({ t: 'Vitamin D missed 4 times', s: 'Make it a full alarm' });
    expect(compute(stats({ missedDoses: [{ med: 'Vitamin D', n: 4, style: 'Alarm' }] })).care[0].s).toBe('Move the reminder to a better time');
    expect(JSON.stringify(c)).not.toMatch(/take it|you should take|dose for you/i);
  });
  it('LEARN-Report-28 a car PUC that expires in 16 days is "Car PUC ends soon" with its date', () => {
    const c = compute(stats({ expiring: [{ name: 'Car PUC', daysLeft: 16, date: '2026-12-26' }] }));
    expect(c.care[0]).toMatchObject({ t: 'Car PUC ends soon', s: 'Expires 26 December' });
    expect(candidates(stats({ expiring: [{ name: 'Car PUC', daysLeft: 16, date: '2026-12-26' }] }))[0].score).toBe(68);
  });
  it('LEARN-Report-29 an item that expired 3 days ago says expired, with a score of 100', () => {
    const input = stats({ expiring: [{ name: 'Passport', daysLeft: -3, date: '2026-12-03' }] });
    expect(compute(input).care[0]).toMatchObject({ t: 'Passport expired', s: 'Expired 3 days ago' });
    expect(candidates(input)[0].score).toBe(100);
  });
  it('LEARN-Report-32 with 5 candidates the top 3 by score stay and a tie keeps the fixed order', () => {
    const input = stats({
      habitMisses: [miss('Gym', 4, 5)], // C1 80
      expiring: [{ name: 'Passport', daysLeft: 10, date: '2026-12-16' }], // C6 80, ties C1
      calls: [{ name: 'Asha Rao', late: 21, every: 14 }], // C4 75
      missedDoses: [{ med: 'Iron', n: 3, style: 'Notification' }], // C5 60
      eatOut: 5, prevEatOut: 3, // C3 50
    });
    expect(candidates(input).map((c) => c.id)).toEqual(['C1', 'C6', 'C4', 'C5', 'C3']);
    const c = compute(input);
    expect(c.care.map((l) => l.t)).toEqual(['Gym slipped', 'Passport ends soon', 'Asha is waiting']);
  });
  it('LEARN-Report-33 with nothing to raise Take care is one row, "Nothing is on fire"', () => {
    const c = compute(stats());
    expect(c.care).toEqual([{ key: 'nothing', t: 'Nothing is on fire', s: 'Keep the same energy' }]);
  });
});

describe('Report focus next', () => {
  const three = stats({ habitMisses: [miss('Gym', 5, 5)], eatOut: 7, prevEatOut: 3, calls: [{ name: 'Asha Rao', late: 21, every: 14 }], deliveredMin: 1200 });
  it('LEARN-Report-34 habit, ate out and call lines raised give one focus line each, in the same order', () => {
    const c = compute(three);
    expect(c.care.map((l) => l.t)).toEqual(['Gym slipped', 'Ate out 7 times', 'Asha is waiting']);
    expect(c.focus.map((l) => l.t)).toEqual(['Show up for Gym', 'Cook 4 dinners at home', 'Call Asha by Wednesday']);
    expect(c.focus[0].s).toBe('You did 0 of 5. Aim for 2');
  });
  it('LEARN-Report-35 one line raised and a 5 day streak fills the rest with the streak milestone', () => {
    const c = compute(stats({ habitMisses: [miss('Gym', 4, 5)], mainStreak: 5 }));
    expect(c.focus.map((l) => l.t)).toEqual(['Show up for Gym', 'Streak to 7']);
    expect(c.focus[1].s).toBe('2 days to go');
  });
  it('LEARN-Report-36 a recap delivered at 8 pm says "Plan them tonight" and one at 10 am says "today"', () => {
    const eat = { eatOut: 5, prevEatOut: 2 };
    expect(compute(stats({ ...eat, deliveredMin: 1200 })).focus[0]).toMatchObject({ t: 'Cook 3 dinners at home', s: 'Plan them tonight' });
    expect(compute(stats({ ...eat, deliveredMin: 600 })).focus[0].s).toBe('Plan them today');
  });
});

describe('Report thin weeks and pings', () => {
  it('LEARN-Report-37 a week with 2 active days is a thin recap with quiet week copy and no lists', () => {
    const c = compute(stats({ activeDays: 2, habitMisses: [miss('Gym', 4, 5)] }));
    expect(c.kind).toBe('thin');
    expect(c.big).toBe('Quiet week');
    expect(c.care).toEqual([]);
    expect(c.focus).toEqual([]);
    expect(c.ping.title).toBe('Your week was quiet');
  });
  it('LEARN-Report-38 the ping reads "Your week just dropped" and its body stays under 120 characters', () => {
    const c = compute(stats({ mainStreak: 24, gymSessions: 5, litDays: 6, prevBestLit: 4 }));
    expect(c.ping.title).toBe('Your week just dropped');
    expect(c.ping.body).toBe('Best week this month. 24 day streak. See what to fix and what to focus on.');
    const long = compute(stats({ period: 'Month', days: 30, showedUp: 26, activeDays: 26, mainStreak: 24, bestStreakBefore: 3, gymSessions: 5, startDay: '2026-11-01', endDay: '2026-11-30' }));
    expect(long.ping.body.length).toBeLessThan(120);
    expect(long.ping.title).toBe('Your month just dropped');
  });
  it('LEARN-Report-39 the ping never carries a sleep, steps or screen time value', () => {
    const c = compute(stats({ sleep: { avgMin: 425, nights: 5, worst: { day: '2026-12-04', min: 340 }, prevAvgMin: null }, waterAvgMl: 900, waterGoalMl: 2500, gymSessions: 4 }));
    expect(c.sub + c.tiles.map((t) => t.n).join()).toMatch(/7h 5m/);
    expect(`${c.ping.title} ${c.ping.body}`).not.toMatch(/7h|5h 40m|sleep|steps|screen|water/i);
  });
});

describe('Report snapshots', () => {
  const sunday8pm = atMin('2026-12-06', 1200);
  it('LEARN-Report-48 a launch after Sunday 8 pm with no snapshot builds that Sunday\'s recap', () => {
    const at = useTestClock('2026-12-07T09:00');
    closePeriods(at);
    const week = useRecap.getState().snapshots.find((s) => s.period === 'Week')!;
    expect(week).toMatchObject({ endDay: '2026-12-06', startDay: '2026-11-30', scheduledFor: sunday8pm, seenAt: null });
  });
  it('LEARN-Report-49 closing periods again adds no second snapshot', () => {
    const at = useTestClock('2026-12-07T09:00');
    closePeriods(at);
    const n = useRecap.getState().snapshots.length;
    expect(closePeriods(at)).toBe(0);
    expect(useRecap.getState().snapshots).toHaveLength(n);
  });
  it('LEARN-Report-50 an account that started on Friday gets no recap for the Sunday before', () => {
    useRecap.setState(recapEmpty());
    const at = useTestClock('2026-12-11T09:00');
    closePeriods(at);
    expect(useRecap.getState().snapshots).toEqual([]);
    useTestClock('2026-12-14T09:00');
    closePeriods(Date.now());
    expect(useRecap.getState().snapshots.map((s) => s.endDay)).toContain('2026-12-13');
  });
  it('LEARN-Report-51 habit data edited after the snapshot does not change the snapshot', () => {
    useHabits.setState(makeData({ habits: [makeHabit({ id: 'pooja', name: 'Pooja' })], ticks: ticksFor('pooja', [-10, -9, -8, -7, -6, -5, -4]) }));
    closePeriods(useTestClock('2026-12-07T09:00'));
    const before = JSON.stringify(useRecap.getState().snapshots.find((s) => s.period === 'Week'));
    useHabits.setState(makeData({ habits: [makeHabit({ id: 'pooja', name: 'Pooja' })], ticks: [] }));
    closePeriods(useTestClock('2026-12-07T10:00'));
    expect(JSON.stringify(useRecap.getState().snapshots.find((s) => s.period === 'Week'))).toBe(before);
  });
});

describe('Report missed recap launch', () => {
  const MIN = 60_000;
  const DAY = 86_400_000;
  const at0 = atMin('2026-12-07', 9 * 60);
  const snap = (o: Partial<RecapSnapshot> = {}): RecapSnapshot => ({
    id: 's', createdAt: at0, updatedAt: at0, deletedAt: null, period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', scheduledFor: at0 - 3 * 3_600_000,
    deliveredAt: null, seenAt: null, interstitialShownAt: null, plans: {}, kind: 'full', title: 'The recap', range: '30 Nov to 6 Dec', big: 'Solid week. Room to push.', sub: 'x',
    tiles: [], care: [], focus: [], ping: { title: 'Your week just dropped', body: 'b' }, ...o,
  });
  it('LEARN-Report-53 a snapshot that dropped 10 minutes ago does not open the screen, 20 minutes ago does', () => {
    expect(missedRecap([snap({ scheduledFor: at0 - 10 * MIN })], at0)).toBeUndefined();
    expect(missedRecap([snap({ scheduledFor: at0 - 20 * MIN })], at0)?.id).toBe('s');
  });
  it('LEARN-Report-54 a week 9 days old does not open the screen and Brain still says New', () => {
    const old = snap({ scheduledFor: at0 - 9 * DAY });
    expect(missedRecap([old], at0)).toBeUndefined();
    useRecap.setState({ snapshots: [old] });
    expect(stat('recap.hasNew', undefined, at0)).toBe(true);
    expect(missedRecap([snap({ scheduledFor: at0 - 7 * DAY })], at0)?.id).toBe('s');
  });
  it('LEARN-Report-55 a recap whose screen was shown once is not shown again', () => {
    expect(missedRecap([snap({ interstitialShownAt: at0 - 1000 })], at0)).toBeUndefined();
  });
  it('LEARN-Report-56 a week and a month both unseen show the newer one', () => {
    const month = snap({ id: 'm', period: 'Month', startDay: '2026-11-01', endDay: '2026-11-30', scheduledFor: atMin('2026-12-01', 540) });
    const week = snap({ id: 'w' });
    expect(missedRecap([month, week], at0)?.id).toBe('w');
    expect(missedRecap([week, month], at0)?.id).toBe('w');
    expect(month.seenAt).toBeNull();
    useRecap.setState({ snapshots: [month, week] });
    expect(stat('recap.hasNew', undefined, at0)).toBe(true);
  });
  it('LEARN-Report-57 a launch that came from tapping a notification does not open the screen', () => {
    expect(missedRecap([snap()], at0, { fromNotification: true })).toBeUndefined();
    expect(missedRecap([snap()], at0, { fromNotification: false })?.id).toBe('s');
  });
  it('LEARN-Report-58 coming back after 10 minutes away does not open the screen, after 40 minutes does', () => {
    expect(missedRecap([snap()], at0, { backgroundMs: 10 * MIN })).toBeUndefined();
    expect(missedRecap([snap()], at0, { backgroundMs: 40 * MIN })?.id).toBe('s');
  });
  it('LEARN-Report-59 an unseen quiet recap does not open the screen', () => {
    expect(missedRecap([snap({ kind: 'thin' })], at0)).toBeUndefined();
  });
});

describe('Report alarms and the old scheduler', () => {
  it('LEARN-Report-79 an old Weekly recap alarm at 20:30 is gone from Alarms and becomes the recap time', async () => {
    const seed = v1Seed();
    const old = { alarms: seed.alarms.map((a) => (a.kind === 'recap' ? { ...a, minutes: 1230 } : a)) };
    const out = migrateAlarmsV1(old as never, { now: Date.now() } as never) as unknown as { alarms: { label: string; kind: string }[]; legacyRecapMin: number | null };
    expect(out.alarms.some((a) => a.kind === 'recap' || a.label === 'Weekly recap')).toBe(false);
    expect(out.legacyRecapMin).toBe(1230);
    const { useAlarms } = require('@/features/alarms/store') as typeof import('@/features/alarms/store');
    useAlarms.setState({ ...useAlarms.getState(), alarms: [], legacyRecapMin: out.legacyRecapMin });
    const { bootHabits } = require('@/features/habits/boot') as typeof import('@/features/habits/boot');
    await bootHabits();
    expect(useRecap.getState().prefs.weeklyMin).toBe(1230);
    expect(useAlarms.getState().legacyRecapMin).toBeNull();
  });
  it('LEARN-Report-45 no source file calls scheduleRecaps and alarms/schedule.ts has no recap branch', () => {
    const walk = (dir: string): string[] => fs.readdirSync(dir).flatMap((n) => (/\.(ts|tsx)$/.test(n) ? [path.join(dir, n)] : /^[\w-]+$/.test(n) && !n.includes('.') ? walk(path.join(dir, n)) : []));
    const src = path.resolve(__dirname, '../../src');
    const hits = walk(src).filter((f) => !f.includes('__tests__') && /scheduleRecaps/.test(fs.readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
    const sched = path.join(src, 'features/alarms/schedule.ts');
    if (fs.existsSync(sched)) expect(fs.readFileSync(sched, 'utf8')).not.toMatch(/recap/i);
    expect(walk(src).length).toBeGreaterThan(100);
  });
});
