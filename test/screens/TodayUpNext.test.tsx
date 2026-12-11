// Today: the "Next: ..." line in the hero, and the long press sheet on a habit row.
import Main from '@/app/index';
import { useCalendar } from '@/features/calendar/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { isDone } from '@/features/habits/streak';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { dayKey } from '@/lib/time';
import { router } from 'expo-router';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const push = router.push as jest.Mock;
const EVERY = [true, true, true, true, true, true, true];
const addHabit = (name: string, time: number) =>
  useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
});

describe('Today, up next and the habit sheet', () => {
  it('TODAY-UpNext-10 the hero names the next thing with a time today', async () => {
    addHabit('Gym', 18 * 60 + 30);
    await renderScreen(<Main />);
    expect(screen.getByText(/^Next: Gym at 6:30 ?pm$/i)).toBeTruthy();
  });

  it('TODAY-UpNext-11 a calendar event earlier in the day beats the habit', async () => {
    addHabit('Gym', 18 * 60 + 30);
    useCalendar.getState().addEvent({ kind: 'Plan', title: 'Dentist', date: dayKey(), time: 11 * 60 });
    await renderScreen(<Main />);
    expect(screen.getByText(/^Next: Dentist at 11:00 ?am$/i)).toBeTruthy();
    expect(screen.queryByText(/^Next: Gym/)).toBeNull();
  });

  it('TODAY-UpNext-12 nothing left today shows no Next line', async () => {
    addHabit('Gym', 7 * 60);
    await renderScreen(<Main />);
    expect(screen.queryByText(/^Next: /)).toBeNull();
  });

  it('TODAY-Sheet-01 a long press opens the sheet with See streak and Edit, and no Skip', async () => {
    const id = addHabit('Gym', 18 * 60);
    await renderScreen(<Main />);
    await fireEvent(screen.getByLabelText(/^Gym, /), 'longPress');
    expect(screen.getByText('See streak')).toBeTruthy();
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.queryByText('Skip today')).toBeNull();
    // The long press did not tick it.
    expect(isDone(useHabits.getState(), id, dayKey())).toBe(false);
    await fireEvent.press(screen.getByText('See streak'));
    expect(push).toHaveBeenLastCalledWith({ pathname: '/Habit', params: { id } });
  });

  it('TODAY-Sheet-02 Edit opens HabitAdd with the habit id', async () => {
    const id = addHabit('Gym', 18 * 60);
    await renderScreen(<Main />);
    await fireEvent(screen.getByLabelText(/^Gym, /), 'longPress');
    await fireEvent.press(screen.getByText('Edit'));
    expect(push).toHaveBeenLastCalledWith({ pathname: '/HabitAdd', params: { id } });
  });
});
