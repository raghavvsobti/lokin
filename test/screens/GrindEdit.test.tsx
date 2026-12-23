import '@/features';
import * as router from 'expo-router';

import HabitAdd from '@/app/HabitAdd';
import { makeHabit } from '@/features/habits/__tests__/helpers';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { queuePicked, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  params({});
  (router.router.back as jest.Mock).mockClear();
});

const type = (name: string) => fireEvent.changeText(screen.getByLabelText('Habit'), name);
const save = () => fireEvent.press(screen.getByText('Save'));
const pickEnd = async (min: number) => {
  queuePicked(wallDate(2026, 12, 10, min));
  await fireEvent.press(screen.getByLabelText(/^Ends, /));
};

describe('HabitAdd start, end and link', () => {
  it('GRIND-Edit-01 a new habit ends 30 minutes after its start and saves the end', async () => {
    await renderScreen(<HabitAdd />);
    expect(screen.getByLabelText('Starts, 7:00 am')).toBeTruthy();
    expect(screen.getByLabelText('Ends, 7:30 am')).toBeTruthy();
    await type('Gym');
    await save();
    expect(useHabits.getState().habits[0]).toMatchObject({ time: 420, end: 450 });
  });

  it('GRIND-Edit-02 moving the start keeps the length', async () => {
    await renderScreen(<HabitAdd />);
    await pickEnd(480);
    await waitFor(() => expect(screen.getByLabelText('Ends, 8:00 am')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('5 minutes later'));
    expect(screen.getByLabelText('Starts, 7:05 am')).toBeTruthy();
    expect(screen.getByLabelText('Ends, 8:05 am')).toBeTruthy();
    await type('Gym');
    await save();
    expect(useHabits.getState().habits[0]).toMatchObject({ time: 425, end: 485 });
  });

  it('GRIND-Edit-03 an end at or before the start is refused with a line saying why', async () => {
    await renderScreen(<HabitAdd />);
    await type('Gym');
    await pickEnd(420);
    await waitFor(() => expect(screen.getByText('End time must be after the start.')).toBeTruthy());
    await save();
    expect(useHabits.getState().habits).toHaveLength(0);
    expect(router.router.back).not.toHaveBeenCalled();
    await pickEnd(465);
    await waitFor(() => expect(screen.queryByText('End time must be after the start.')).toBeNull());
    await save();
    expect(useHabits.getState().habits[0].end).toBe(465);
  });

  it('GRIND-Edit-04 Linked to shows what the name suggests and saves the pick', async () => {
    useHabits.setState({ habits: [makeHabit({ id: 'm', name: 'Meditation', short: 'Medit', time: 480 })] });
    params({ id: 'm' });
    await renderScreen(<HabitAdd />);
    expect(screen.getByRole('radio', { name: 'Zen mode' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByText('When you finish a Zen session or a gym day, Betterish asks to tick this.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Nothing' }));
    await save();
    expect(useHabits.getState().habits[0].link).toBeNull();
  });

  it('GRIND-Edit-05 a new habit saves the link the person picks', async () => {
    await renderScreen(<HabitAdd />);
    await type('Lift');
    expect(screen.getByRole('radio', { name: 'Gym' }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Zen mode' }));
    await save();
    expect(useHabits.getState().habits[0].link).toBe('zen');
  });

  it('GRIND-Edit-06 an old habit with no end shows 30 minutes after its start', async () => {
    useHabits.setState({ habits: [makeHabit({ id: 'o', name: 'Old', short: 'Old', time: 540 })] });
    params({ id: 'o' });
    await renderScreen(<HabitAdd />);
    expect(screen.getByLabelText('Ends, 9:30 am')).toBeTruthy();
  });
});
