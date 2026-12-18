import '@/features';

import { useCheckin } from '@/features/checkin/store';
import { blankDay, QUESTIONS } from '@/features/checkin/logic';
import { useGym, type GymSession } from '@/features/gym/store';
import { empty as habitsEmpty, useHabits } from '@/features/habits/store';
import { makeHabit, tickOn } from '@/features/habits/__tests__/helpers';
import { useJournal, type JournalEntry } from '@/features/journal/store';
import { useMemories, type Memory } from '@/features/memories/store';
import { useSquad, type CallLog } from '@/features/squad/store';
import { useStops } from '@/features/habits/stops';
import { useStories, type Story } from '@/features/stories/store';
import { useWater, type WaterEntry } from '@/features/water/store';
import { useZen } from '@/features/zen/store';
import type { ZenLog } from '@/features/zen/logic';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays, atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';

const TODAY = '2026-12-10';
const d = (n: number) => addDays(TODAY, n);
const RANGE = { from: d(-6), to: TODAY };

beforeEach(() => {
  useTestClock('2026-12-10T10:20');
  registry.resetAll();
});

describe('the numbers Spark reads from each feature', () => {
  it('SPARK-30 habits: ticks and steps by day, and the flame by day', () => {
    useHabits.setState({ ...habitsEmpty(), habits: [makeHabit({ id: 'a' }), makeHabit({ id: 'b' })], ticks: [tickOn('a', TODAY), tickOn('b', TODAY), tickOn('a', d(-2))], target: 1 });
    useStops.setState({ steps: { a: [{ id: 's1', text: 'One' }, { id: 's2', text: 'Two' }], b: [{ id: 's3', text: 'Three' }] }, notes: {}, checks: { [TODAY]: { a: ['s1', 's2'], b: [] }, [d(-1)]: { a: ['s1'] } } });
    expect(stat('habits.ticksByDay', RANGE)).toEqual({ [TODAY]: 2, [d(-2)]: 1 });
    expect(stat('habits.stepsDoneByDay', RANGE)).toEqual({ [TODAY]: 1 });
    const flame = stat('habits.flameDays', RANGE)!;
    expect(flame.days[TODAY]).toBe('lit');
    expect(flame.days[d(-2)]).toBe('lit');
    expect(flame.days[d(-3)]).toBe('missed');
    expect(Object.keys(flame.days)).toHaveLength(7);
  });

  it('SPARK-31 water: days the drinks reached that day\'s goal', () => {
    const drink = (day: string, ml: number) => create<WaterEntry>({ ml, at: atMin(day, 600), day, source: 'app' }, atMin(day, 600));
    useWater.setState({ entries: [drink(TODAY, 2500), drink(d(-1), 2000), drink(d(-2), 1500), drink(d(-2), 1000)] });
    expect(stat('water.goalDays', RANGE)).toEqual([d(-2), TODAY]);
  });

  it('SPARK-32 check-in: days with every question answered', () => {
    const full = { ...blankDay(d(-1)), drinks: 'None' as const, groom: [], meals: { breakfast: { what: 'Eggs', food: 'Healthy' as const, skipped: false, at: 0 }, lunch: { what: '', food: null, skipped: true, at: 0 }, dinner: { what: 'Dal', food: 'Okay' as const, skipped: false, at: 0 } } };
    expect(QUESTIONS).toHaveLength(6);
    expect(QUESTIONS.map((q) => q.id)).toContain('meds');
    useCheckin.setState({ days: [full, { ...full, day: TODAY, groom: null }] });
    expect(stat('checkin.fullDays', RANGE)).toEqual([d(-1)]);
  });

  it('SPARK-33 journal, zen and gym days', () => {
    useJournal.setState({ entries: [create<JournalEntry>({ day: TODAY, text: 'A good one', mood: 'Good', promptId: 0 }), create<JournalEntry>({ day: d(-1), text: '', mood: null, promptId: 0 })] });
    expect(stat('journal.pageDays', RANGE)).toEqual([TODAY]);
    useZen.setState({ log: [create<ZenLog>({ day: TODAY, secs: 60 }, atMin(TODAY, 600)), create<ZenLog>({ day: d(-1), secs: 59 }, atMin(d(-1), 600)), create<ZenLog>({ day: d(-2), secs: 30 }, atMin(d(-2), 600)), create<ZenLog>({ day: d(-2), secs: 40 }, atMin(d(-2), 600))] });
    expect(stat('zen.doneDays', RANGE)).toEqual([d(-2), TODAY]);
    const sess = (date: string, status: GymSession['status']) => create<GymSession>({ date, dayIndex: 0, type: 'Push', startedAt: 0, endedAt: 1, status, sets: [], restEndsAt: null, restNext: '' }, atMin(date, 600));
    useGym.setState({ sessions: [sess(TODAY, 'done'), sess(TODAY, 'done'), sess(d(-1), 'discarded'), sess(d(-3), 'active')] });
    expect(stat('gym.doneDays', RANGE)).toEqual([TODAY]);
  });

  it('SPARK-34 squad calls, memories and stories by the day they were saved', () => {
    const call = (day: string) => create<CallLog>({ personId: 'p', at: atMin(day, 600), source: 'manual' }, atMin(day, 600));
    useSquad.setState({ calls: [call(TODAY), call(TODAY), call(d(-1))] });
    expect(stat('squad.callDays', RANGE)).toEqual({ [TODAY]: 2, [d(-1)]: 1 });
    const mem = (at: number) => create<Memory>({ text: 'x', day: d(-30), people: [], media: [] }, at);
    useMemories.setState({ memories: [mem(atMin(TODAY, 600)), mem(atMin(TODAY, 700)), mem(atMin(d(-1), 600))] });
    expect(stat('memories.savedByDay', RANGE)).toEqual({ [TODAY]: 2, [d(-1)]: 1 });
    const story = (at: number) => create<Story>({ title: 't', body: 'b', when: null, people: [], tags: [], media: [], memoryIds: [], journalDays: [] }, at);
    useStories.setState({ stories: [story(atMin(d(-2), 600))] });
    expect(stat('stories.savedByDay', RANGE)).toEqual({ [d(-2)]: 1 });
  });

  it('SPARK-127 calls, Zen and gym days made more than a day after their day earn nothing', () => {
    const late = atMin(TODAY, 600);
    useSquad.setState({ calls: [create<CallLog>({ personId: 'p', at: atMin(d(-5), 600), source: 'manual' }, late), create<CallLog>({ personId: 'p', at: atMin(d(-1), 600), source: 'manual' }, late)] });
    expect(stat('squad.callDays', RANGE)).toEqual({ [d(-1)]: 1 });
    useZen.setState({ log: [create<ZenLog>({ day: d(-4), secs: 600 }, late), create<ZenLog>({ day: d(-1), secs: 600 }, late)] });
    expect(stat('zen.doneDays', RANGE)).toEqual([d(-1)]);
    const sess = (date: string) => create<GymSession>({ date, dayIndex: 0, type: 'Push', startedAt: 0, endedAt: 1, status: 'done', sets: [], restEndsAt: null, restNext: '' }, late);
    useGym.setState({ sessions: [sess(d(-3)), sess(TODAY)] });
    expect(stat('gym.doneDays', RANGE)).toEqual([TODAY]);
  });
});
