import '@/features';
import { useTestClock } from '../../../../test/clock';
import { makeHabit, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { useHabits } from '@/features/habits/store';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays } from '@/lib/time';

import { renderScreen, screen } from '../../../../test/render';
import { LOOKS } from '../art';
import { Mascot } from '../Mascot';
import { MOODS, moodOf, type MoodInput } from '../mood';

const base: MoodInput = { min: 12 * 60, lit: false, planned: 2, done: 0, yesterdayMissed: false, firstEnd: 8 * 60 + 30 };
const TZ = 'Asia/Dubai';
const at = (hm: string) => useTestClock(`${TODAY}T${hm}`, TZ);

describe('moodOf', () => {
  it('FLAME-01 a lit flame blazes', () => {
    expect(moodOf({ ...base, lit: true, done: 2 })).toBe('blazing');
  });
  it('FLAME-02 some done and not lit is warm', () => {
    expect(moodOf({ ...base, done: 1, min: 20 * 60 })).toBe('warm');
  });
  it('FLAME-03 nothing ticked after 18:00 shivers', () => {
    expect(moodOf({ ...base, firstEnd: 22 * 60, min: 18 * 60 })).toBe('shivering');
    expect(moodOf({ ...base, firstEnd: 22 * 60, min: 18 * 60 - 1 })).toBe('warm');
  });
  it('FLAME-04 nothing ticked after the first stop ended shivers', () => {
    expect(moodOf({ ...base, min: 8 * 60 + 30 })).toBe('shivering');
    expect(moodOf({ ...base, min: 8 * 60 + 29 })).toBe('warm');
  });
  it('FLAME-05 night sleeps, 23:00 to 5:00', () => {
    expect(moodOf({ ...base, lit: true, min: 23 * 60 })).toBe('asleep');
    expect(moodOf({ ...base, min: 4 * 60 + 59 })).toBe('asleep');
    expect(moodOf({ ...base, min: 5 * 60, firstEnd: 9 * 60 })).toBe('warm');
    expect(moodOf({ ...base, min: 22 * 60 + 59, lit: true })).toBe('blazing');
  });
  it('FLAME-06 yesterday missed and nothing today sleeps, but not once something is ticked', () => {
    expect(moodOf({ ...base, yesterdayMissed: true, min: 7 * 60 })).toBe('asleep');
    expect(moodOf({ ...base, yesterdayMissed: true, done: 1 })).toBe('warm');
    expect(moodOf({ ...base, yesterdayMissed: true, lit: true })).toBe('blazing');
  });
  it('FLAME-07 a rest day is warm, never shivering', () => {
    expect(moodOf({ ...base, planned: 0, firstEnd: null, min: 20 * 60, yesterdayMissed: true })).toBe('warm');
  });
});

describe('stat flame.mood', () => {
  beforeEach(() => {
    registry.resetAll();
  });
  const gym = (over = {}) => makeHabit({ id: 'gym', name: 'Gym', time: 7 * 60, end: 8 * 60, ...over });
  const set = (habits: ReturnType<typeof gym>[], ticks: ReturnType<typeof tickOn>[] = []) => useHabits.setState({ habits, ticks } as never);

  it('FLAME-10 reads the habits: lit, warm, shivering', () => {
    set([gym(), makeHabit({ id: 'read', name: 'Read', time: 21 * 60 })], [tickOn('gym', addDays(TODAY, -1)), tickOn('read', addDays(TODAY, -1))]);
    at('10:00');
    expect(stat('flame.mood')).toBe('shivering');
    set([gym()], [tickOn('gym', TODAY)]);
    expect(stat('flame.mood')).toBe('blazing');
    set([gym(), makeHabit({ id: 'read', name: 'Read', time: 21 * 60 })], [tickOn('gym', addDays(TODAY, -1)), tickOn('read', addDays(TODAY, -1)), tickOn('read', TODAY)]);
    useHabits.setState({ target: 'all' } as never);
    expect(stat('flame.mood')).toBe('warm');
  });

  it('FLAME-11 a missed yesterday with nothing today sleeps in the morning', () => {
    set([gym()], []);
    at('06:00');
    expect(stat('flame.mood')).toBe('asleep');
  });

  it('FLAME-12 the clock moves it to asleep at 23:00', () => {
    set([gym()], [tickOn('gym', addDays(TODAY, -1)), tickOn('gym', TODAY)]);
    at('22:00');
    expect(stat('flame.mood')).toBe('blazing');
    at('23:00');
    expect(stat('flame.mood')).toBe('asleep');
  });
});

describe('Mascot', () => {
  it('FLAME-20 every mood has a look and the face changes with the mood', () => {
    expect(MOODS.map((m) => LOOKS[m].shapes.length)).toHaveLength(4);
    const faces = new Set(MOODS.map((m) => JSON.stringify(LOOKS[m].shapes.slice(2))));
    expect(faces.size).toBe(4);
    expect(LOOKS.asleep.zs.length).toBeGreaterThan(0);
  });
  it.each(MOODS)('FLAME-21 draws %s with a label', async (m) => {
    await renderScreen(<Mascot mood={m} size={64} />);
    expect(screen.getByLabelText(`Flame, ${m}`)).toBeTruthy();
  });
});
