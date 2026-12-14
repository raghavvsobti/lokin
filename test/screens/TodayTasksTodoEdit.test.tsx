import * as router from 'expo-router';

import RemindEdit from '@/app/RemindEdit';
import TodoEdit from '@/app/TodoEdit';
import { planReminders } from '@/features/alarms/planners';
import { useNotes } from '@/features/notes/store';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import type { TasksData } from '@/features/tasks/types';
import { registry } from '@/lib/registry';
import { ToastHost, toast } from '@/ui';
import { advance, useTestClock } from '../clock';
import { pickerCalls, queuePicked, setLocale, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen, within } from '../render';

const A = () => useTasks.getState();
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const find = (id: string) => A().todos.find((t) => t.id === id)!;
const step = (id: string, title: string, doneAt: number | null = null) => ({ id, title, doneAt });
const remArgs = { from: '', trigger: 'Time', date: '2026-12-11', time: 19 * 60, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '' } as const;

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  toast('.', { ms: 1 }); // the toast store is global: clear what a test before left
  advance(5);
  registry.resetAll();
  useTasks.setState(tasksEmpty());
  params({});
  (router.router.push as jest.Mock).mockClear();
  (router.router.back as jest.Mock).mockClear();
});

describe('TodoEdit', () => {
  it('TODAY-TodoEdit-01 a new task with an empty title cannot be saved', async () => {
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByText('Save'));
    expect(A().todos).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Task'), '   ');
    await fireEvent.press(screen.getByText('Save'));
    expect(A().todos).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Task'), 'Pay rent');
    await fireEvent.press(screen.getByText('Save'));
    expect(A().todos.map((t) => t.title)).toEqual(['Pay rent']);
  });

  it('TODAY-TodoEdit-02 typing a step and pressing Enter adds it and keeps the input open and empty', async () => {
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByText('Add a step'));
    const field = screen.getByLabelText('New step');
    await fireEvent.changeText(field, 'Pack bag');
    await fireEvent(field, 'submitEditing');
    expect(screen.getByLabelText('Pack bag')).toBeTruthy();
    const again = screen.getByLabelText('New step');
    expect(again.props.value).toBe('');
    expect(again.props.autoFocus).toBe(true);
    expect(again.props.submitBehavior).toBe('submit');
    await fireEvent.changeText(again, 'Book cab');
    await fireEvent(again, 'submitEditing');
    expect(screen.getByLabelText('Book cab')).toBeTruthy();
  });

  it('TODAY-TodoEdit-03 the "Delete step" accessibility action removes the step', async () => {
    const id = A().addTodo({ title: 'Trip', steps: [step('a', 'Pack bag'), step('b', 'Book cab')] });
    params({ id });
    await renderScreen(<TodoEdit />);
    const row = screen.getByLabelText('Pack bag');
    expect(row.props.accessibilityActions).toEqual([{ name: 'delete', label: 'Delete step' }]);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
    expect(find(id).steps.map((s) => s.title)).toEqual(['Book cab']);
    expect(screen.queryByLabelText('Pack bag')).toBeNull();
  });

  it('TODAY-TodoEdit-04 moving step 3 up twice puts it first and the order is saved', async () => {
    const id = A().addTodo({ title: 'Trip', steps: [step('a', 'One'), step('b', 'Two'), step('c', 'Three')] });
    params({ id });
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByLabelText('Move Three up'));
    await fireEvent.press(screen.getByLabelText('Move Three up'));
    expect(find(id).steps.map((s) => s.title)).toEqual(['Three', 'One', 'Two']);
  });

  it('TODAY-TodoEdit-05 picking 20 December shows "Sunday, 20 December" and stores the day', async () => {
    setLocale({ languageTag: 'en-IN', regionCode: 'IN' });
    const id = A().addTodo({ title: 'Trip' });
    params({ id });
    await renderScreen(<TodoEdit />);
    queuePicked(wallDate(2026, 12, 20));
    await fireEvent.press(screen.getByLabelText(/^Due, /));
    expect(pickerCalls()[0]).toMatchObject({ mode: 'date' });
    expect(find(id).due).toBe('2026-12-20');
    expect(screen.getByLabelText('Due, Sunday, 20 December')).toBeTruthy();
  });

  it('TODAY-TodoEdit-06 clearing the due date removes it', async () => {
    const id = A().addTodo({ title: 'Trip', due: '2026-12-20' });
    params({ id });
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByLabelText('Clear Due'));
    expect(find(id).due).toBeNull();
    expect(screen.getByLabelText('Due, not set')).toBeTruthy();
  });

  it('TODAY-TodoEdit-08 the 30 min estimate chip stores 30 minutes, pressing it again clears it', async () => {
    const id = A().addTodo({ title: 'Trip' });
    params({ id });
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByRole('radio', { name: '30 min' }));
    expect(find(id).estimateMin).toBe(30);
    expect(screen.getAllByText('30 min')).toHaveLength(2); // the Estimate row and the chip
    await fireEvent.press(screen.getByRole('radio', { name: '30 min' }));
    expect(find(id).estimateMin).toBeNull();
  });

  it('TODAY-TodoEdit-09 a new task can be given a reminder: the task is kept and Save on the reminder links it', async () => {
    await renderScreen(<TodoEdit />);
    await fireEvent.changeText(screen.getByLabelText('Task'), 'Pay rent');
    await fireEvent.press(screen.getByText('Remind me'));
    const [todo] = A().todos;
    expect(todo.title).toBe('Pay rent');
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/RemindEdit', params: { task: todo.id } }));
    params({ task: todo.id });
    await renderScreen(<RemindEdit />);
    await fireEvent.press(screen.getByText('Save'));
    const rid = find(todo.id).reminderId;
    expect(rid).toBeTruthy();
    expect(A().reminders.find((r) => r.id === rid)).toMatchObject({ title: 'Pay rent', todoId: todo.id });
  });

  it('TODAY-TodoEdit-10 a linked note shows its title and tapping opens that note', async () => {
    const nid = useNotes.getState().add({ title: 'Trip' });
    const id = A().addTodo({ title: 'Plan', project: 'Mumbai', noteId: nid });
    params({ id });
    await renderScreen(<TodoEdit />);
    const row = screen.getByRole('button', { name: /Linked note/ });
    expect(within(row).getByText('Trip')).toBeTruthy();
    await fireEvent.press(row);
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/NoteEdit', params: { id: nid } }));
  });

  it('TODAY-TodoEdit-11 with no linked note the row says "Add" and never shows the project', async () => {
    const id = A().addTodo({ title: 'Plan', project: 'Mumbai' });
    params({ id });
    await renderScreen(<TodoEdit />);
    const row = screen.getByRole('button', { name: /Linked note/ });
    expect(within(row).getByText('Add')).toBeTruthy();
    expect(within(row).queryByText('Mumbai')).toBeNull();
  });

  it('TODAY-TodoEdit-13 the Main quest switch makes an existing task the main quest', async () => {
    const id = A().addTodo({ title: 'Plan' });
    params({ id });
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByRole('switch', { name: /Main quest/ }));
    expect(find(id).main).toBe(true);
  });

  it('TODAY-TodoEdit-15 Undo after deleting restores the task and its reminder, and the reminder rings again', async () => {
    const rid = A().saveReminder({ ...remArgs, title: 'Pay rent' } as never);
    const id = A().addTodo({ title: 'Pay rent', reminderId: rid });
    params({ id });
    await renderScreen(<><TodoEdit /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete task'));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(find(id).deletedAt).not.toBeNull();
    expect(A().reminders[0].deletedAt).not.toBeNull();
    const at = Date.now();
    expect(planReminders({ tasks: { todos: A().todos, reminders: A().reminders } as TasksData }, at)).toHaveLength(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(find(id).deletedAt).toBeNull();
    expect(A().reminders[0].deletedAt).toBeNull();
    expect(planReminders({ tasks: { todos: A().todos, reminders: A().reminders } as TasksData }, at).length).toBeGreaterThan(0);
  });

  it('TODAY-TodoEdit-16 Cancel on a new task with a title asks "Discard this task?" and nothing is saved', async () => {
    await renderScreen(<TodoEdit />);
    await fireEvent.changeText(screen.getByLabelText('Task'), 'Pay rent');
    await fireEvent.press(screen.getByLabelText('Back to Tasks'));
    expect(screen.getByText('Discard this task?')).toBeTruthy();
    expect(router.router.back).not.toHaveBeenCalled();
    expect(A().todos).toHaveLength(0);
  });

  it('TODAY-TodoEdit-16 Cancel on an untouched new task just goes back', async () => {
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByLabelText('Back to Tasks'));
    expect(screen.queryByText('Discard this task?')).toBeNull();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('TodoEdit blocked Save', () => {
  it('TODAY-TodoEdit-40 no title: Save buzzes, saves nothing and shows Name it first in red', async () => {
    await renderScreen(<TodoEdit />);
    expect(screen.queryByText('Name it first.')).toBeNull();
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(A().todos).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Name it first.')).toBe(true);
    await fireEvent.changeText(screen.getByLabelText('Task'), 'Pay rent');
    expect(screen.queryByText('Name it first.')).toBeNull();
  });

  it('TODAY-TodoEdit-30 Mark done finishes the task from its own page, offers Undo and goes back to the list', async () => {
    const id = A().addTodo({ title: 'Pay rent' });
    params({ id });
    await renderScreen(<><TodoEdit /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Mark done'));
    expect(find(id).doneAt).not.toBeNull();
    expect(screen.getByText('Pay rent done.')).toBeTruthy();
    expect(router.router.back).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(find(id).doneAt).toBeNull();
  });

  it('TODAY-TodoEdit-31 a finished task offers Reopen and a new task has no Mark done', async () => {
    const id = A().addTodo({ title: 'Pay rent' });
    A().toggleTodo(id);
    params({ id });
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByText('Reopen task'));
    expect(find(id).doneAt).toBeNull();
    params({});
    await renderScreen(<TodoEdit />);
    expect(screen.queryByText('Mark done')).toBeNull();
  });

  it('TODAY-TodoEdit-32 Today and Tomorrow set the due date in one tap, and tapping the same one again clears it', async () => {
    const id = A().addTodo({ title: 'Pay rent' });
    params({ id });
    await renderScreen(<TodoEdit />);
    await fireEvent.press(screen.getByText('Tomorrow'));
    expect(find(id).due).toBe('2026-12-11');
    await fireEvent.press(screen.getAllByText('Today')[0]!);
    expect(find(id).due).toBe('2026-12-10');
    await fireEvent.press(screen.getAllByText('Today')[0]!);
    expect(find(id).due).toBeNull();
  });
});
