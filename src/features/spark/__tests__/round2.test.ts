import '@/features';

import { makeData, makeHabit, settled, tickOn } from '@/features/habits/__tests__/helpers';
import { useDiscover } from '@/features/discover/store';
import { useHabits } from '@/features/habits/store';
import { usePrivate } from '@/features/private/store';
import { useSquad } from '@/features/squad/store';
import { useWords, type WordDrop } from '@/features/words/store';
import { useZen } from '@/features/zen/store';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays, atMin, minOf } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { hasChain, POINTS, earned, blankInput } from '../earn';
import { goldenOf } from '../golden';
import { resetSparkSummary } from '../selectors';

const TODAY = '2026-12-10';
const d = (n: number) => addDays(TODAY, n);
const summary = () => stat('spark.summary')!;

/** Habits that start at 6:00, 6:30 and 7:00, all before any golden hour (8:00 at the earliest). Yesterday is lit, so no comeback. */
function setHabits(times = [360, 390, 420]) {
  const habits = times.map((time, i) => makeHabit({ id: `h${i}`, time, activeFrom: d(-60), flameFrom: d(-60), order: i }));
  const ticks = habits.map((h) => tickOn(h.id, d(-1)));
  useHabits.setState(settled(makeData({ habits, ticks, target: 1 })));
  return habits;
}

/** Tick a habit at a wall clock time today. */
function tickAt(id: string, hhmm: string, day = TODAY) {
  useTestClock(`${day}T${hhmm}`);
  useHabits.getState().tick(id, TODAY, true);
}

beforeEach(() => {
  useTestClock(`${TODAY}T05:00`);
  registry.resetAll();
  resetSparkSummary();
});

describe('on time ticks', () => {
  it('SPARK-130 a tick within 10 minutes before or after the start earns +15, a later one does not', () => {
    setHabits();
    tickAt('h0', '06:10');
    expect(summary().onTimeToday).toBe(1);
    tickAt('h1', '06:20');
    expect(summary().onTimeToday).toBe(2);
    tickAt('h2', '07:11');
    expect(summary().onTimeToday).toBe(2);
    expect(summary().week.ontime).toBe(30);
    // 3 ticks (30), 2 on time (30), the lit flame (20)
    expect(summary().earnedToday).toBe(80);
  });

  it('SPARK-131 ticking a past day late never counts, and unticking takes the bonus back', () => {
    setHabits();
    useTestClock(`${TODAY}T07:00`);
    useHabits.getState().tick('h0', d(-2), true, 'backfill');
    expect(stat('habits.tickTimes', { from: d(-3), to: TODAY })![d(-2)]).toBeUndefined();
    tickAt('h0', '05:55');
    expect(summary().onTimeToday).toBe(1);
    useHabits.getState().tick('h0', TODAY, false);
    expect(summary().onTimeToday).toBe(0);
    expect(summary().week.ontime).toBe(0);
  });

  it('SPARK-132 three on-time ticks in a row light the blue flame, +10 once a day, and a late tick breaks the chain', () => {
    setHabits();
    tickAt('h0', '06:00');
    tickAt('h1', '06:30');
    expect(summary().blueFlame).toBe(false);
    tickAt('h2', '07:05');
    expect(summary().blueFlame).toBe(true);
    expect(summary().week.chain).toBe(POINTS.chain);
    expect(hasChain([{ onTime: true }, { onTime: false }, { onTime: true }, { onTime: true }])).toBe(false);
    expect(hasChain([{ onTime: false }, { onTime: true }, { onTime: true }, { onTime: true }])).toBe(true);
  });
});

describe('people, first visits and the small daily things', () => {
  it('SPARK-134 adding a person pays 20, a first birthday or phone 10, a talking point 5, up to 5 each a day', () => {
    useTestClock(`${TODAY}T09:00`);
    const ids = Array.from({ length: 6 }, (_, i) => useSquad.getState().addPerson({ name: `P${i}`, rel: 'Friend', phone: '+971500000000', birthday: { d: 3, m: 4 } }));
    expect(summary().week.people).toBe(5 * 20 + 5 * 10);
    const first = ids[0]!;
    useSquad.getState().addTalk(first, 'Ask about the trip');
    const talk = useSquad.getState().people.find((p) => p.id === first)!.talk![0]!;
    useSquad.getState().doneTalk(first, talk.id, true);
    expect(summary().week.people).toBe(5 * 20 + 5 * 10 + 5);
    useSquad.getState().doneTalk(first, talk.id, false);
    expect(summary().week.people).toBe(5 * 20 + 5 * 10);
  });

  it('SPARK-135 a person made long after the day it claims is counted when it was made, and sample people never count', () => {
    useTestClock(`${TODAY}T09:00`);
    const input = blankInput();
    expect(stat('squad.sparkPeople', { from: d(-30), to: TODAY })).toEqual({});
    useSquad.getState().addPerson({ name: 'Late', rel: 'Friend' });
    expect(stat('squad.sparkPeople', { from: d(-30), to: TODAY })).toEqual({ [TODAY]: { added: 1, filled: 0, talk: 0 } });
    expect(input.people).toEqual({});
    expect(summary().week.people).toBe(20);
  });

  it('SPARK-136 the first time a place is opened pays 10, once per place, and a place opened before it was kept pays nothing', () => {
    useTestClock(`${TODAY}T09:00`);
    useDiscover.setState({ ...useDiscover.getState(), opened: { Notes: 5 }, first: {} });
    useDiscover.getState().markOpened('Water');
    useDiscover.getState().markOpened('Water');
    useDiscover.getState().markOpened('Notes');
    expect(summary().week.visits).toBe(10);
    useDiscover.getState().markOpened('Todo');
    expect(summary().week.visits).toBe(20);
  });

  it('SPARK-137 Zen with Do Not Disturb on pays 5 once a day, for a session of 5 minutes or more', () => {
    useTestClock(`${TODAY}T09:00`);
    useZen.getState().credit(atMin(TODAY, 540), 360, false);
    expect(summary().week.zendnd).toBe(0);
    useZen.getState().credit(atMin(TODAY, 560), 300, true);
    useZen.getState().credit(atMin(TODAY, 580), 120, true);
    expect(summary().week.zen).toBe(10);
    expect(summary().week.zendnd).toBe(5);
  });

  it("SPARK-138 playing today's word pays 5 once a day", () => {
    useTestClock(`${TODAY}T09:00`);
    const drop = create<WordDrop>({ day: TODAY, words: [{ word: 'Laconic', handled: null }] }, atMin(TODAY, 480));
    useWords.setState({ drops: [drop] });
    expect(summary().week.word).toBe(0);
    useWords.setState({ drops: [{ ...drop, words: [{ word: 'Laconic', handled: 'knew' }] }] });
    expect(summary().week.word).toBe(5);
  });

  it('SPARK-139 each day in the private log that counts pays 10, and Spark reads it without that log needing to exist', () => {
    useTestClock(`${TODAY}T09:00`);
    const tracker = { id: 'q', name: 'Quit', icon: 'dot', goal: 'quit' as const, weeklyLimit: 3, archived: false, history: [{ day: d(-3), kind: 'quit' as const }], createdAt: 0, updatedAt: 0, deletedAt: null };
    usePrivate.setState({ trackers: [tracker], entries: [] } as never);
    expect(stat('private.quitDays' as never)).toEqual([d(-3), d(-2), d(-1)]);
    expect(summary().week.quit).toBe(30);
  });
});

describe('golden hour', () => {
  it('SPARK-144 every day has one hour between 8:00 and 21:00 and the same day always has the same hour', () => {
    for (let n = 0; n < 400; n++) {
      const g = goldenOf(d(n));
      expect(g.startMin).toBeGreaterThanOrEqual(480);
      expect(g.endMin).toBeLessThanOrEqual(1260);
      expect(g.endMin - g.startMin).toBe(60);
      expect(goldenOf(d(n))).toEqual(g);
    }
    expect(new Set(Array.from({ length: 60 }, (_, n) => goldenOf(d(n)).startMin)).size).toBeGreaterThan(8);
    expect(stat('spark.goldenHour')).toEqual(goldenOf(TODAY));
  });

  it('SPARK-145 a tick made in the golden hour counts again, one outside it does not', () => {
    const g = goldenOf(TODAY);
    const habit = makeHabit({ id: 'g', time: g.startMin - 3, activeFrom: d(-60), flameFrom: d(-60) });
    useHabits.setState(settled(makeData({ habits: [habit], ticks: [tickOn('g', d(-1))], target: 1 })));
    useTestClock(`${TODAY}T${String(Math.floor((g.startMin + 5) / 60)).padStart(2, '0')}:${String((g.startMin + 5) % 60).padStart(2, '0')}`);
    useHabits.getState().tick('g', TODAY, true);
    expect(minOf(useHabits.getState().ticks.at(-1)!.createdAt)).toBe(g.startMin + 5);
    // 10 for the tick and 15 on time, each paid again inside the golden hour
    expect(summary().week.golden).toBe(25);
    expect(earned(blankInput(), TODAY).total).toBe(0);
  });
});
