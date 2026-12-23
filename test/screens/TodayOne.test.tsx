// Today: the day ring, the clearer flame line, and "Pick one thing for me".
import Main from '@/app/index';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { isDone } from '@/features/habits/streak';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { useDayKey } from '@/lib/time';
import { useTestClock } from '../clock';
import { fireEvent, renderHook, renderScreen, screen } from '../render';

const EVERY = [true, true, true, true, true, true, true];
const addHabit = (name: string, time: number) =>
  useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  // The Card top. The Sky top has its own file, TodaySky.test.tsx.
  useSettings.setState({ homeTop: 'card' });
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
});

describe('Today, one thing', () => {
  it('TODAY-One-06 the row opens a sheet with the habit whose time has passed, and Done ticks it', async () => {
    const gym = addHabit('Gym', 7 * 60);
    addHabit('Read', 21 * 60);
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByText('Pick one thing for me'));
    expect(screen.getByText('One thing. Right now.')).toBeTruthy();
    expect(screen.getByText('Its time has passed. Still counts.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Done'));
    const { result } = await renderHook(() => useDayKey());
    expect(isDone(useHabits.getState(), gym, result.current)).toBe(true);
    expect(screen.queryByText('One thing. Right now.')).toBeNull();
  });

  it('TODAY-One-07 Another moves to the next thing', async () => {
    addHabit('Gym', 7 * 60);
    addHabit('Read', 21 * 60);
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByText('Pick one thing for me'));
    await fireEvent.press(screen.getByText('Another'));
    expect(screen.getByText('Get ahead of your day.')).toBeTruthy();
  });

  it('TODAY-Main-40 with no habits there is no ring and no pick row', async () => {
    await renderScreen(<Main />);
    expect(screen.queryByTestId('day-ring')).toBeNull();
    expect(screen.queryByText('Pick one thing for me')).toBeNull();
  });

  it('TODAY-Main-41 the ring shows done of planned', async () => {
    addHabit('Gym', 7 * 60);
    await renderScreen(<Main />);
    expect(screen.getByTestId('day-ring')).toBeTruthy();
    expect(screen.getByLabelText('0 of 1 done, open routine')).toBeTruthy();
  });
});
