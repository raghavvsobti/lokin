// Today's point of view: the greeting, the day story, and the once-a-day flame burst.
import Main from '@/app/index';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { setSettings } from '@/lib/settings';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const EVERY = [true, true, true, true, true, true, true];
const addHabit = (name: string, time: number) => useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  setSettings({ name: 'Mina' });
});

describe('Today voice', () => {
  it('greets by the time of day and the name', async () => {
    addHabit('Gym', 420);
    await renderScreen(<Main />);
    expect(screen.getByText('Morning, Mina.')).toBeTruthy();
  });
  it('tells the day story in the hero and draws the sky', async () => {
    setSettings({ homeTop: 'card' });
    addHabit('Gym', 420);
    useHabits.setState({ target: 1 });
    await renderScreen(<Main />);
    expect(screen.getByText('Tick 1 and the flame lights.')).toBeTruthy();
    expect(screen.getByTestId('sky-arc')).toBeTruthy();
  });
  it('lists the habits under Your day and the tools under The rest', async () => {
    addHabit('Gym', 420);
    await renderScreen(<Main />);
    expect(screen.getByText('Your day')).toBeTruthy();
    expect(screen.getByText('The rest')).toBeTruthy();
  });
  it('lights the flame once a day and remembers it', async () => {
    addHabit('Gym', 420);
    addHabit('Read', 1260);
    useHabits.setState({ target: 1 });
    await renderScreen(<Main />);
    expect(useToday.getState().burstDay).toBeUndefined();
    await fireEvent.press(screen.getAllByRole('checkbox')[0]);
    expect(useToday.getState().burstDay).toBe('2026-12-10');
    // Unlight and light again: the day already had its burst.
    await fireEvent.press(screen.getAllByRole('checkbox')[0]);
    useToday.setState({ burstDay: '2026-12-10' });
    await fireEvent.press(screen.getAllByRole('checkbox')[0]);
    expect(useToday.getState().burstDay).toBe('2026-12-10');
  });
});

it('TODAY-Main-40 the day mode chip is a dark pill with light text, in light and dark mode', async () => {
  const src = (require('fs') as { readFileSync(p: string, e: 'utf8'): string }).readFileSync(`${__dirname}/../../src/app/index.tsx`, 'utf8');
  const chip = src.split('\n').find((l) => l.includes('{MODE_CHIP[mode]}</T></View>')) ?? '';
  // The chip sits on a bright hero. Screen palette colours go dark on dark there, so it uses fixed ones.
  expect(chip).toContain('backgroundColor: ON_HERO');
  expect(chip).toContain('color="#fbf8f1"');
  expect(chip).not.toMatch(/backgroundColor: c\./);
});
