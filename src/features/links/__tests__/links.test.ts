import { useGym, type GymSession } from '@/features/gym/store';
import { useHabits } from '@/features/habits/store';
import type { HabitLink } from '@/features/habits/types';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays, atMin } from '@/lib/time';
import { useZen } from '@/features/zen/store';
import '@/features';
import { useTestClock } from '../../../../test/clock';
import { notNow, tickLinked, zenEnded } from '../actions';
import { gymDoneToday, pending, question, tickedText, zenDoneToday } from '../logic';
import { empty, seed, useLinks } from '../store';

const TODAY = '2026-12-10'; // a Thursday
const NEW = { short: 'x', time: 420, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Sun' } as Record<string, unknown>;
const add = (name: string, link?: HabitLink | null) => useHabits.getState().add({ ...NEW, name, ...(link === undefined ? {} : { link }) } as never);
const zenLog = (day: string, secs: number) => useZen.setState({ log: [{ id: day, day, secs, createdAt: 1, updatedAt: 1, deletedAt: null }] });
const gymDone = (date: string, over: Partial<GymSession> = {}): GymSession => ({
  id: `s-${date}`, createdAt: 1, updatedAt: 1, deletedAt: null, date, dayIndex: 3, type: 'Push', startedAt: atMin(date, 420), endedAt: atMin(date, 470), status: 'done', sets: [], restEndsAt: null, restNext: '', ...over,
});
const asked = () => (stat('links.pending') ?? []).map((h) => h.name);

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${TODAY}T12:00`, 'UTC');
});

describe('links logic', () => {
  const habit = (name: string, link?: HabitLink | null) => {
    const id = add(name, link);
    return useHabits.getState().habits.find((h) => h.id === id)!;
  };
  const done = { zenDoneToday: true, gymDoneToday: false };

  it('GRIND-Link-10 a linked, scheduled, unticked habit whose thing happened today is pending', () => {
    const m = habit('Meditation');
    const g = habit('Gym');
    expect(pending([m, g], new Set(), TODAY, {}, done, []).map((h) => h.name)).toEqual(['Meditation']);
    expect(pending([m, g], new Set(), TODAY, {}, { zenDoneToday: false, gymDoneToday: true }, []).map((h) => h.name)).toEqual(['Gym']);
    expect(pending([m, g], new Set(), TODAY, {}, { zenDoneToday: false, gymDoneToday: false }, [])).toEqual([]);
  });

  it('GRIND-Link-11 a habit answered Not now today is not asked again', () => {
    const m = habit('Meditation');
    expect(pending([m], new Set(), TODAY, {}, done, [m.id])).toEqual([]);
  });

  it('GRIND-Link-12 a ticked, skipped or not scheduled habit is not asked', () => {
    const m = habit('Meditation');
    expect(pending([m], new Set([m.id]), TODAY, {}, done, [])).toEqual([]);
    expect(pending([m], new Set(), TODAY, {}, done, [], new Set([m.id]))).toEqual([]);
    const weekdays = { ...m, days: [true, true, true, false, true, true, true] };
    expect(pending([weekdays], new Set(), TODAY, {}, done, [])).toEqual([]);
    const sickable = { ...m, pauseIn: ['Sick' as const] };
    expect(pending([sickable], new Set(), TODAY, { [TODAY]: 'Sick' }, done, [])).toEqual([]);
  });

  it('GRIND-Link-13 an explicit link of null is never asked, and the person can link a habit named something else', () => {
    const none = habit('Meditation', null);
    const picked = habit('Evening sit', 'zen');
    expect(pending([none, picked], new Set(), TODAY, {}, done, []).map((h) => h.name)).toEqual(['Evening sit']);
  });

  it('GRIND-Link-14 Zen is done today with a finished session or one minute of listening', () => {
    const row = (day: string, secs: number) => ({ day, secs, deletedAt: null });
    expect(zenDoneToday([], null, TODAY)).toBe(false);
    expect(zenDoneToday([row(TODAY, 59)], null, TODAY)).toBe(false);
    expect(zenDoneToday([row(TODAY, 60)], null, TODAY)).toBe(true);
    expect(zenDoneToday([row(addDays(TODAY, -1), 900)], null, TODAY)).toBe(false);
    expect(zenDoneToday([{ ...row(TODAY, 900), deletedAt: 5 }], null, TODAY)).toBe(false);
    expect(zenDoneToday([], TODAY, TODAY)).toBe(true);
    expect(zenDoneToday([], addDays(TODAY, -1), TODAY)).toBe(false);
  });

  it('GRIND-Link-15 the gym is done today when a workout finished today, not when open, discarded or from yesterday', () => {
    expect(gymDoneToday([gymDone(TODAY)], TODAY)).toBe(true);
    expect(gymDoneToday([gymDone(TODAY, { status: 'active', endedAt: null })], TODAY)).toBe(false);
    expect(gymDoneToday([gymDone(TODAY, { status: 'discarded' })], TODAY)).toBe(false);
    expect(gymDoneToday([gymDone(addDays(TODAY, -1))], TODAY)).toBe(false);
  });

  it('GRIND-Link-16 the copy is plain and names the habit', () => {
    expect(question('zen', 'Meditation')).toBe('You finished a Zen session. Tick Meditation?');
    expect(question('gym', 'Gym')).toBe('You finished your gym day. Tick Gym?');
    expect(tickedText('Meditation', true)).toBe('Meditation ticked. Flame is lit.');
    expect(tickedText('Meditation', false)).toBe('Meditation ticked.');
  });
});

describe('links store and actions', () => {
  it('GRIND-Link-17 the seed differs from empty and keeps only recent days', () => {
    expect(seed(atMin(TODAY, 720))).not.toEqual(empty());
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) useLinks.getState().later('b', d);
    notNow('a');
    expect(Object.keys(useLinks.getState().asked).sort()).toEqual(['2026-12-03', '2026-12-04', '2026-12-10']);
  });

  it('GRIND-Link-18 the stat lists a linked habit after Zen, and Not now hides it for the day only', () => {
    const id = add('Meditation');
    expect(asked()).toEqual([]);
    zenLog(TODAY, 600);
    expect(asked()).toEqual(['Meditation']);
    notNow(id);
    expect(asked()).toEqual([]);
    useTestClock('2026-12-11T12:00', 'UTC');
    zenLog('2026-12-11', 600);
    expect(asked()).toEqual(['Meditation']);
  });

  it('GRIND-Link-19 a finished session asks even when it was shorter than a minute', () => {
    add('Meditation');
    zenLog(TODAY, 20);
    expect(asked()).toEqual([]);
    zenEnded();
    expect(asked()).toEqual(['Meditation']);
  });

  it('GRIND-Link-20 Tick it ticks the habit for today and asks no more', () => {
    const id = add('Gym');
    useGym.setState({ sessions: [gymDone(TODAY)] });
    expect(asked()).toEqual(['Gym']);
    tickLinked(id, 'Gym');
    const ticks = useHabits.getState().ticks.filter((t) => t.habitId === id && t.deletedAt === null);
    expect(ticks.map((t) => t.day)).toEqual([TODAY]);
    expect(asked()).toEqual([]);
  });

  it('GRIND-Link-21 nothing is ticked until the person presses Tick it', () => {
    const id = add('Meditation');
    zenLog(TODAY, 900);
    zenEnded();
    expect(asked()).toEqual(['Meditation']);
    expect(useHabits.getState().ticks.some((t) => t.habitId === id)).toBe(false);
  });
});
