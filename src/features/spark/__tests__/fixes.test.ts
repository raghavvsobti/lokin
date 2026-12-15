import '@/features';

import { useHabits } from '@/features/habits/store';
import { makeData, makeHabit, range, settled, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { useTasks } from '@/features/tasks/store';
import { makeBriefInput } from '@/features/today/briefInput';
import { useToday } from '@/features/today/store';
import { useWater, type WaterEntry } from '@/features/water/store';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { stat } from '@/lib/stats';
import { addDays } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { balanceNow, buy, rollWindow, whyNot } from '../actions';
import { bootSpark } from '../boot';
import { earnedOver, sumDays, windowOf } from '../earn';
import { sparkInput } from '../selectors';
import { boostDaysOf, useSparkStore } from '../store';

const d = (n: number) => addDays(TODAY, n);
const summary = () => stat('spark.summary')!;

/** One habit, ticked on the given offsets (0 is today). Target 1, so a tick lights the flame. */
function setHabits(offsets: number[]) {
  const habit = makeHabit({ id: 'a', activeFrom: d(-400), flameFrom: d(-400) });
  useHabits.setState(settled(makeData({ habits: [habit], ticks: offsets.map((o) => tickOn('a', d(o))), target: 1 }), {}, TODAY));
}

beforeEach(() => {
  useTestClock(`${TODAY}T10:20`);
  registry.resetAll();
});

describe('Spark fixes', () => {
  it('SPARK-119 on a 100 day streak the week is the last 7 days of the window pass', () => {
    setHabits(range(0, -109));
    const s = summary();
    const win = windowOf(TODAY);
    const all = earnedOver(sparkInput(win, Date.now(), []), win);
    const last7 = { from: d(-6), to: TODAY };
    const sum = Object.entries(all.byDay).filter(([k]) => k >= last7.from && k <= last7.to).reduce((n, [, v]) => n + v, 0);
    expect(s.weekTotal).toBe(sum);
    expect(s.weekTotal).toBe(7 * 45);
    // 30 a day, x1.5 from the 100th lit day: the streak kind is 15 a day.
    expect(s.week.streak).toBe(7 * 15);
    expect(sumDays(all, last7).byKind).toEqual(s.week);
    expect(Object.values(s.week).reduce((n, v) => n + v, 0)).toBe(s.weekTotal);
  });

  it('SPARK-120 a phone date that goes forward and back does not count rolled days twice', () => {
    setHabits([-364, -363, 0]);
    rollWindow(TODAY);
    expect(summary().lifetime).toBe(110);
    useTestClock(`${d(1)}T10:20`);
    expect(rollWindow(d(1))).toBe(40);
    expect(stat('spark.summary')!.lifetime).toBe(110);
    // Back to the real date.
    useTestClock(`${TODAY}T10:20`);
    expect(stat('spark.summary')!.lifetime).toBe(110);
    expect(balanceNow()).toBe(110);
    expect(whyNot('freeze')).toBe('You need 290 more Spark.');
    expect(windowOf(TODAY, useSparkStore.getState().rolled).from).toBe(d(-363));
    expect(windowOf(TODAY).from).toBe(d(-364));
  });

  it('SPARK-121 when the stores did not load in time the roll waits for the next open', async () => {
    useSettings.setState({ onboarded: true });
    setHabits([-1]);
    const wait = jest.spyOn(registry, 'whenHydrated').mockResolvedValue('timeout');
    await bootSpark();
    expect(useSparkStore.getState().rolled).toBe('');
    wait.mockResolvedValue('ok');
    await bootSpark();
    expect(useSparkStore.getState().rolled).toBe(d(-365));
    wait.mockRestore();
  });

  it('SPARK-122 the first open with nothing earned writes nothing, so the phone still reads as empty', () => {
    expect(rollWindow(TODAY)).toBe(0);
    expect(useSparkStore.getState().rolled).toBe('');
    expect(registry.hasUserData()).toBe(false);
  });

  it('SPARK-123 the badge, the pop and the level up share one summary until something changes', () => {
    setHabits([-1, 0]);
    const a = stat('spark.summary');
    expect(stat('spark.summary')).toBe(a);
    useHabits.getState().tick('a', TODAY, false);
    const b = stat('spark.summary');
    expect(b).not.toBe(a);
    expect(b?.earnedToday).toBe(0);
    useTestClock(`${d(1)}T00:30`);
    expect(stat('spark.summary')?.today).toBe(d(1));
  });

  it('SPARK-124 one store that cannot be read does not take Spark down with it', () => {
    setHabits([-1, 0]);
    useWater.setState({ entries: 'broken' as never });
    expect(summary().earnedToday).toBe(30);
  });

  it('SPARK-125 the Brief counts the freezes bought in the shop like the Streak page', () => {
    setHabits(range(-1, -3));
    useSparkStore.setState({ before: 1000 });
    expect(buy('freeze').ok).toBe(true);
    const input = makeBriefInput({ habits: useHabits.getState(), tasks: useTasks.getState(), today: useToday.getState() }, Date.now());
    expect(input.streak.freezes).toBe(1);
    expect(boostDaysOf(useSparkStore.getState())).toEqual([]);
  });

  it('SPARK-126 drinks logged long after their day earn nothing, one logged the next day does', () => {
    const drink = (day: string, made: string) => create<WaterEntry>({ ml: 3000, at: 0, day, source: 'app' }, new Date(`${made}T10:00:00`).getTime());
    useWater.setState({ entries: [drink(d(-1), TODAY), drink(d(-20), TODAY)] });
    expect(stat('water.goalDays', { from: d(-30), to: TODAY })).toEqual([d(-1)]);
  });
});
