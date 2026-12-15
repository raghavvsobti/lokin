// Today: shake opens one suggestion, once, and stays quiet while it is open and for 3 s after.
jest.mock('@/ui/shake', () => ({ useShake: jest.fn() }));
jest.mock('@/features/security/focused', () => ({ useShowing: jest.fn(() => true) }));

import Main from '@/app/index';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { advance, useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';

const mockShowing = (jest.requireMock('@/features/security/focused') as { useShowing: jest.Mock }).useShowing;
const mockShake = (jest.requireMock('@/ui/shake') as { useShake: jest.Mock }).useShake;
const EVERY = [true, true, true, true, true, true, true];
const addHabit = (name: string, time: number) =>
  useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });

/** What the screen last passed to useShake. */
const last = () => {
  const call = mockShake.mock.calls[mockShake.mock.calls.length - 1] as [() => void, boolean];
  return { shake: call[0], on: call[1] };
};

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  mockShake.mockClear();
  mockShowing.mockReturnValue(true);
  addHabit('Gym', 7 * 60);
  addHabit('Read', 21 * 60);
});

describe('Today, shake', () => {
  it('SHAKE-01 a shake opens the suggestion sheet once', async () => {
    await renderScreen(<Main />);
    expect(last().on).toBe(true);
    await act(async () => { last().shake(); });
    expect(screen.getByText('One thing. Right now.')).toBeTruthy();
    expect(screen.getByText('Its time has passed. Still counts.')).toBeTruthy();
  });

  it('SHAKE-02 while the sheet is open the shake is switched off, and a stray shake keeps the same suggestion', async () => {
    await renderScreen(<Main />);
    await act(async () => { last().shake(); });
    expect(last().on).toBe(false);
    await act(async () => { last().shake(); });
    expect(screen.getByText('Its time has passed. Still counts.')).toBeTruthy();
    expect(screen.queryByText('Get ahead of your day.')).toBeNull();
  });

  it('SHAKE-03 Another is the only way to the next suggestion', async () => {
    await renderScreen(<Main />);
    await act(async () => { last().shake(); });
    await fireEvent.press(screen.getByText('Another'));
    expect(screen.getByText('Get ahead of your day.')).toBeTruthy();
  });

  it('SHAKE-04 after closing, shakes are ignored for 3 seconds, then work again', async () => {
    await renderScreen(<Main />);
    await act(async () => { last().shake(); });
    await fireEvent.press(screen.getByLabelText('Close'));
    expect(screen.queryByText('One thing. Right now.')).toBeNull();
    expect(last().on).toBe(false);
    await act(async () => { advance(2900); });
    expect(last().on).toBe(false);
    await act(async () => { advance(200); });
    expect(last().on).toBe(true);
    await act(async () => { last().shake(); });
    expect(screen.getByText('One thing. Right now.')).toBeTruthy();
  });

  it('SHAKE-05 with another screen on top the shake is switched off, and on again when Today is back', async () => {
    const view = await renderScreen(<Main />);
    expect(last().on).toBe(true);
    mockShowing.mockReturnValue(false);
    await view.rerender(<Main />);
    expect(last().on).toBe(false);
    mockShowing.mockReturnValue(true);
    await view.rerender(<Main />);
    expect(last().on).toBe(true);
  });
});
