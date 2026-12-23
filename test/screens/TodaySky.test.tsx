// Today with the Sky top: stops on the arc, the next card, Flick, and the way back to the Card.
import * as RN from 'react-native';
import { router } from 'expo-router';

import Main from '@/app/index';
import { useAi } from '@/features/ai/store';
import { useCalendar } from '@/features/calendar/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { isDone } from '@/features/habits/streak';
import { addTimedReminder } from '@/features/tasks/actions';
import { useTasks } from '@/features/tasks/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { dayKey } from '@/lib/time';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, within } from '../render';

const push = router.push as jest.Mock;
const EVERY = [true, true, true, true, true, true, true];
const add = (name: string, time: number) =>
  useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });
const sky = () => within(screen.getByTestId('sky-top'));

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  push.mockClear();
});
afterEach(() => { jest.restoreAllMocks(); });

describe('Today, the Sky top', () => {
  it('SKY-01 is the default, and Card in Settings brings the ring back', async () => {
    add('Gym', 7 * 60);
    await renderScreen(<Main />);
    expect(screen.getByTestId('sky-top')).toBeTruthy();
    expect(screen.queryByTestId('day-ring')).toBeNull();
    await act(async () => { useSettings.setState({ homeTop: 'card' }); });
    expect(screen.queryByTestId('sky-top')).toBeNull();
    expect(screen.getByTestId('day-ring')).toBeTruthy();
    expect(screen.getByTestId('sky-arc')).toBeTruthy();
  });

  it('SKY-02 a stop ticks and unticks its habit and the bubble keeps count', async () => {
    const gym = add('Gym', 7 * 60);
    add('Read', 21 * 60);
    await renderScreen(<Main />);
    expect(screen.getByLabelText('0 of 2 done, open routine')).toBeTruthy();
    await fireEvent.press(sky().getByRole('checkbox', { name: 'Gym' }));
    expect(isDone(useHabits.getState(), gym, dayKey())).toBe(true);
    expect(screen.getByLabelText('1 of 2 done, open routine')).toBeTruthy();
    await fireEvent.press(sky().getByRole('checkbox', { name: 'Gym' }));
    expect(isDone(useHabits.getState(), gym, dayKey())).toBe(false);
  });

  it('SKY-03 the name opens the stop, and a hold opens the habit menu', async () => {
    add('Gym', 18 * 60);
    await renderScreen(<Main />);
    await fireEvent.press(sky().getByLabelText(/^Open Gym, /));
    expect(screen.getByLabelText('Mark as done')).toBeTruthy();
    await fireEvent(sky().getByRole('checkbox', { name: 'Gym' }), 'longPress');
    expect(screen.getByText('Skip today')).toBeTruthy();
  });

  it('SKY-04 the next card finishes a habit', async () => {
    const gym = add('Gym', 18 * 60);
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByLabelText('Done, Gym'));
    expect(isDone(useHabits.getState(), gym, dayKey())).toBe(true);
    expect(screen.getByText('Pick one small thing?')).toBeTruthy();
  });

  it('SKY-05 the next card finishes a reminder, and opens the calendar for an event', async () => {
    add('Gym', 18 * 60);
    const id = addTimedReminder({ title: 'Laundry', date: dayKey(), time: 10 * 60 });
    useCalendar.getState().addEvent({ kind: 'Plan', title: 'Dentist', date: dayKey(), time: 11 * 60 });
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByLabelText('Done, Laundry'));
    expect(useTasks.getState().reminders.find((r) => r.id === id)?.doneOn).toBe(dayKey());
    await fireEvent.press(screen.getByLabelText('Open Dentist'));
    expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/Calendar' }));
  });

  it('SKY-06 twelve habits: a window around now, and the rest one tap away', async () => {
    for (let i = 0; i < 12; i++) add(`Habit ${i}`, 360 + i * 60);
    await renderScreen(<Main />);
    expect(sky().getAllByRole('checkbox').length).toBeLessThanOrEqual(5);
    await fireEvent.press(sky().getByLabelText(/ later, open routine$/));
    expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/Routine' }));
  });

  it('SKY-07 Flick opens the chat, and there is only one Flick button', async () => {
    add('Gym', 7 * 60);
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByLabelText('Ask Flick'));
    expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/Ai' }));
  });

  it('SKY-08 with the Flick button switched off Flick is a picture', async () => {
    add('Gym', 7 * 60);
    useAi.setState({ bubble: false });
    await renderScreen(<Main />);
    expect(screen.queryByLabelText('Ask Flick')).toBeNull();
  });

  it('SKY-09 on a wide browser the arc takes the place of the day card and the road', async () => {
    Object.defineProperty(RN.Platform, 'OS', { configurable: true, get: () => 'web' });
    jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 1440, height: 900, scale: 1, fontScale: 1 });
    add('Gym', 7 * 60);
    await renderScreen(<Main />);
    expect(sky().getByRole('checkbox', { name: 'Gym' })).toBeTruthy();
    expect(screen.queryByLabelText('Tick Gym')).toBeNull();
    expect(screen.queryByTestId('day-ring')).toBeNull();
    expect(screen.getByLabelText('Quick add')).toBeTruthy();
  });
});
