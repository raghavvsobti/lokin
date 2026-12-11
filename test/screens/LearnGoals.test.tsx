import { router, useLocalSearchParams } from 'expo-router';

import Goals from '@/app/Goals';
import GoalAdd from '@/app/GoalAdd';
import { useGoals, empty as goalsEmpty, type NewGoal } from '@/features/goals/store';
import { useHabits } from '@/features/habits/store';
import { makeData, makeHabit, ticksFor } from '@/features/habits/__tests__/helpers';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const manual: NewGoal = { name: 'Run 10 km', area: 'Body', unit: 'km', target: 10, progress: { mode: 'manual' }, dueDay: null, nextStep: '', nudge: null };
const linked = (): NewGoal => ({ ...manual, name: 'Pooja 5 days', unit: '', target: 5, progress: { mode: 'habit', habitId: 'pooja', habitName: 'Pooja', since: '2026-12-01' } });

const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);

beforeEach(async () => {
  params({});
  await registry.whenHydrated();
  useGoals.setState(goalsEmpty());
  useHabits.setState(makeData({ habits: [makeHabit({ id: 'pooja', name: 'Pooja' })], ticks: ticksFor('pooja', [-1, -2, -3]) }));
  jest.clearAllMocks();
  params({});
  useTestClock('2026-12-10T10:00');
});

describe('Goals and GoalAdd keep linked progress safe', () => {
  it('LEARN-GoalAdd-13b opening a goal in GoalAdd keeps its habit link, its count and its done state', async () => {
    const g = useGoals.getState().addGoal(linked());
    useGoals.getState().updateGoal(g.id, { base: 3 });
    params({ id: g.id });
    await renderScreen(<GoalAdd />);
    await waitFor(() => expect(screen.getByText('Edit goal')).toBeTruthy());
    const after = useGoals.getState().goals[0];
    expect(after.progress.mode).toBe('habit');
    expect(after.base).toBe(3);
    expect(after.completedAt).toBeNull();
  });
  it('LEARN-Goals-05b a done goal stays in Done after GoalAdd opens, never archived by a wrong clock', async () => {
    useHabits.setState(makeData({ habits: [makeHabit({ id: 'pooja', name: 'Pooja' })], ticks: ticksFor('pooja', [-1, -2, -3, -4, -5]) }));
    const g = useGoals.getState().addGoal(linked());
    await renderScreen(<Goals />);
    await waitFor(() => expect(useGoals.getState().goals[0].completedAt).not.toBeNull());
    const at = useGoals.getState().goals[0].completedAt;
    params({ id: g.id });
    await renderScreen(<GoalAdd />);
    expect(useGoals.getState().goals[0].completedAt).toBe(at);
  });
  it('LEARN-Goals-13c archiving the linked habit keeps the goal linked (archive is not delete)', async () => {
    useGoals.getState().addGoal(linked());
    useHabits.getState().archive('pooja');
    await renderScreen(<Goals />);
    await waitFor(() => expect(screen.getByText(/From Pooja/)).toBeTruthy());
    expect(useGoals.getState().goals[0].progress.mode).toBe('habit');
  });
  it('LEARN-GoalAdd-13 deleting the linked habit turns the goal into a hand counted one with the last count', async () => {
    const g = useGoals.getState().addGoal(linked());
    await renderScreen(<Goals />);
    await waitFor(() => expect(useGoals.getState().goals[0].base).toBe(3));
    useHabits.setState(makeData({ habits: [], ticks: [] }));
    await waitFor(() => expect(useGoals.getState().goals[0].progress.mode).toBe('manual'));
    expect(useGoals.getState().goals.find((x) => x.id === g.id)!.base).toBe(3);
  });
  it('LEARN-Goals-03 +1 on a manual goal writes a log row and Undo takes it back', async () => {
    useGoals.getState().addGoal(manual);
    await renderScreen(<><Goals /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Add one to Run 10 km'));
    expect(useGoals.getState().logs.filter((l) => l.deletedAt === null)).toHaveLength(1);
    expect(screen.getByText('1 of 10 km')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(screen.getByText('0 of 10 km')).toBeTruthy();
  });
  it('LEARN-Goals-03b a manual goal with no unit can still move', async () => {
    useGoals.getState().addGoal({ ...manual, name: 'Pooja, 60 days', unit: '', target: 60 });
    await renderScreen(<Goals />);
    await fireEvent.press(screen.getByLabelText('Add one to Pooja, 60 days'));
    expect(screen.getByText('1 of 60')).toBeTruthy();
  });
  it('LEARN-Goals-13 a habit goal shows "From Pooja" and has no +1', async () => {
    useGoals.getState().addGoal(linked());
    await renderScreen(<Goals />);
    expect(screen.getByText(/From Pooja/)).toBeTruthy();
    expect(screen.queryByLabelText(/Add one to/)).toBeNull();
  });
  it('LEARN-Goals-08 a goal due yesterday and not done says Overdue', async () => {
    useGoals.getState().addGoal({ ...manual, dueDay: '2026-12-09' });
    await renderScreen(<Goals />);
    expect(screen.getByText('Overdue')).toBeTruthy();
  });
  it('LEARN-GoalAdd-11 Remove asks first, soft deletes, and Undo restores', async () => {
    const g = useGoals.getState().addGoal(manual);
    params({ id: g.id });
    await renderScreen(<><GoalAdd /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Remove goal'));
    expect(useGoals.getState().goals[0].deletedAt).toBeNull();
    await fireEvent.press(screen.getByText('Remove'));
    expect(useGoals.getState().goals[0].deletedAt).not.toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useGoals.getState().goals[0].deletedAt).toBeNull();
  });
});

describe('GoalAdd Skill', () => {
  it('LEARN-GoalAdd-05 a Skill saves to Level up with its practice per week, and the Goals store is unchanged', async () => {
    const { useGrow } = require('@/features/grow/store') as typeof import('@/features/grow/store');
    params({ seg: 'Skill' });
    await renderScreen(<GoalAdd />);
    await fireEvent.changeText(screen.getByPlaceholderText('Guitar'), 'Guitar');
    await fireEvent.changeText(screen.getByLabelText('Target hours, empty'), '20');
    await fireEvent.changeText(screen.getByLabelText('Practice per week, empty'), '4');
    await fireEvent.press(screen.getByText('Save'));
    const skill = useGrow.getState().skills.find((x) => x.name === 'Guitar');
    expect(skill).toMatchObject({ targetHours: 20, perWeek: 4 });
    expect(useGoals.getState().goals).toEqual([]);
  });
});

describe('GoalAdd, Save with something missing', () => {
  it('LEARN-GoalAdd-19 Save with no name or target buzzes once, saves nothing and shows red lines that clear when fixed', async () => {
    await renderScreen(<GoalAdd />);
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useGoals.getState().goals).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Add a name').props.style).color).toBe('#b3261e');
    expect(flat(screen.getByText('Target must be above 0').props.style).color).toBe('#b3261e');
    await fireEvent.changeText(screen.getByPlaceholderText('Run 10 km'), 'Run');
    expect(screen.queryByText('Add a name')).toBeNull();
    expect(screen.getByText('Target must be above 0')).toBeTruthy();
  });
});
