import '@/features';
import Modes from '@/app/Modes';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
});

describe('Modes', () => {
  it('TODAY-Modes-06 Ends opens the list of end choices and a way to pick a date', async () => {
    useToday.getState().setMode('Travel');
    await renderScreen(<Modes />);
    expect(screen.queryByText('In 3 days')).toBeNull();
    await fireEvent.press(screen.getByText('Ends'));
    for (const t of ['Tonight', 'Tomorrow night', 'In 3 days', 'In a week']) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pick a date').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('In 3 days'));
    expect(useToday.getState().modeEnd).toBe('In 3 days');
    expect(screen.queryByText('Tomorrow night')).toBeNull();
    expect(screen.getAllByText('In 3 days')).toHaveLength(1);
  });

  it('TODAY-Modes-09 a mode row reads its name and what it does, and only the chosen one is marked', async () => {
    useToday.getState().setMode('Sick');
    await renderScreen(<Modes />);
    const sick = screen.getByRole('checkbox', { name: /^Sick\s*Only medicine, water and rest$/ });
    expect(sick.props.accessibilityState.checked).toBe(true);
    const others = screen.getAllByRole('checkbox').filter((n) => n !== sick);
    expect(others).toHaveLength(4);
    expect(others.every((n) => n.props.accessibilityState.checked === false)).toBe(true);
    // Every row is a full width tap target of 44 or more.
    for (const n of screen.getAllByRole('checkbox')) expect(n.props.style.minHeight).toBeGreaterThanOrEqual(44);
  });

  it('TODAY-Modes-10 in Normal there is nothing to end, so no Ends row; picking a mode brings it', async () => {
    await renderScreen(<Modes />);
    expect(screen.queryByText('Ends')).toBeNull();
    await fireEvent.press(screen.getByText('Sick'));
    // No habit pauses in Sick here, so it switches at once.
    expect(screen.getByText('Ends')).toBeTruthy();
  });
});
