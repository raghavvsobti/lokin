import * as router from 'expo-router';

import Todo from '@/app/Todo';
import TodoEdit from '@/app/TodoEdit';
import '@/features/tasks/selectors';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { ToastHost, toast } from '@/ui';
import { advance, useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const A = () => useTasks.getState();
const find = (id: string) => A().todos.find((t) => t.id === id)!;
const screenWithToast = () => (<><Todo /><ToastHost /></>);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  toast('.', { ms: 1 }); // the toast store is global: clear what a test before left
  advance(5);
  registry.resetAll();
  useTasks.setState(tasksEmpty());
  (router.router.push as jest.Mock).mockClear();
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({});
});

describe('Todo screen', () => {
  it('TODAY-Todo-02 tapping the row opens TodoEdit and does not tick the task', async () => {
    const id = A().addTodo({ title: 'Pay rent' });
    await renderScreen(<Todo />);
    await fireEvent.press(screen.getByLabelText('Open Pay rent'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/TodoEdit', params: { id } }));
    expect(find(id).doneAt).toBeNull();
  });

  it('TODAY-Todo-03 the circle ticks and a snackbar offers Undo', async () => {
    const id = A().addTodo({ title: 'Pay rent' });
    await renderScreen(screenWithToast());
    await fireEvent.press(screen.getByLabelText('Pay rent, not done'));
    expect(find(id).doneAt).not.toBeNull();
    expect(screen.getByText('Pay rent done.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
  });

  it('TODAY-Todo-04 pressing Undo in the snackbar opens the task again', async () => {
    const id = A().addTodo({ title: 'Pay rent' });
    await renderScreen(screenWithToast());
    await fireEvent.press(screen.getByLabelText('Pay rent, not done'));
    expect(find(id).doneAt).not.toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(find(id).doneAt).toBeNull();
    expect(screen.getByLabelText('Pay rent, not done')).toBeTruthy();
  });

  it('TODAY-Todo-06 a task due 3 days ago shows "Late, 3d" in its sub line', async () => {
    A().addTodo({ title: 'Pay rent', project: 'Home', due: '2026-12-07' });
    await renderScreen(<Todo />);
    expect(screen.getByText('Home. Late, 3d')).toBeTruthy();
  });

  it('TODAY-Todo-06 a task due today or later is not marked late', async () => {
    A().addTodo({ title: 'Pay rent', due: '2026-12-10' });
    await renderScreen(<Todo />);
    expect(screen.queryByText(/Late/)).toBeNull();
  });

  it('TODAY-Todo-12 finishing the main quest says "Main quest done. You ate." once', async () => {
    const id = A().addTodo({ title: 'Plan trip', main: true, steps: [{ id: 's1', title: 'Book', doneAt: null }, { id: 's2', title: 'Pack', doneAt: 1 }] });
    (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id });
    await renderScreen(<><TodoEdit /><ToastHost /></>);
    expect(screen.queryByText('Main quest done. You ate.')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Book'));
    expect(find(id).doneAt).not.toBeNull();
    expect(screen.getAllByText('Main quest done. You ate.').length).toBeGreaterThan(0);
  });

  it('TODAY-Todo-12 a finished main quest leaves the hero and sits in Done', async () => {
    const id = A().addTodo({ title: 'Plan trip', main: true, steps: [{ id: 's1', title: 'Book', doneAt: null }] });
    A().toggleStep(id, 's1');
    await renderScreen(<Todo />);
    expect(screen.queryByLabelText('Main quest, Plan trip')).toBeNull();
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.getByLabelText('Plan trip, done')).toBeTruthy();
  });

  it('TODAY-Todo-13 the header counts side tasks only, and the open count includes the main quest', async () => {
    for (const title of ['A', 'B', 'C', 'D']) A().addTodo({ title });
    A().addTodo({ title: 'Big one', main: true });
    await renderScreen(<Todo />);
    expect(screen.getByText('4 to do, plus 1 main quest')).toBeTruthy();
    expect(stat('tasks.openCount')).toBe(5);
  });

  it('TODAY-Todo-15 an empty Done tab says "Nothing done yet. Tick one."', async () => {
    A().addTodo({ title: 'Pay rent' });
    await renderScreen(<Todo />);
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.getByText('Nothing done yet. Tick one.')).toBeTruthy();
  });

  it('TODAY-Todo-16 a 120 character title wraps in full and the circle stays 44 by 44 at font scale 2', async () => {
    const title = 'W'.repeat(120);
    A().addTodo({ title });
    const { PixelRatio } = require('react-native') as typeof import('react-native');
    const spy = jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    await renderScreen(<Todo />);
    const label = screen.getByText(title);
    expect(label.props.numberOfLines).toBeUndefined();
    const { StyleSheet } = require('react-native') as typeof import('react-native');
    const circle = StyleSheet.flatten(screen.getByLabelText(`${title}, not done`).props.style);
    expect(circle.width).toBe(44);
    expect(circle.height).toBe(44);
    spy.mockRestore();
  });

  it('TODAY-Todo-30 a task typed into the box at the top is added on Enter, with an Undo, and the box clears', async () => {
    await renderScreen(screenWithToast());
    await fireEvent.changeText(screen.getByLabelText('Task title'), '  Call the plumber ');
    await fireEvent(screen.getByLabelText('Task title'), 'submitEditing');
    expect(A().todos.map((t) => t.title)).toEqual(['Call the plumber']);
    expect(screen.getByText('Added. Tap it to set a date.')).toBeTruthy();
    expect(screen.getByLabelText('Task title').props.value).toBe('');
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(A().todos.filter((t) => t.deletedAt === null)).toHaveLength(0);
  });

  it('TODAY-Todo-31 the Add button files it too, and an empty box files nothing', async () => {
    await renderScreen(screenWithToast());
    await fireEvent.press(screen.getByLabelText('Add task'));
    expect(A().todos).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Task title'), 'Water the plants');
    await fireEvent.press(screen.getByLabelText('Add task'));
    expect(A().todos).toHaveLength(1);
  });
});
