import { planReminders } from '@/features/alarms/planners';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import type { TasksData } from '@/features/tasks/types';
import { formatDay } from '@/lib/format';
import { registry } from '@/lib/registry';
import { useTestClock } from '../../../../test/clock';
import { setLocale } from '../../../../test/mocks';

const A = () => useTasks.getState();
const plan = () => planReminders({ tasks: { todos: A().todos, reminders: A().reminders } as TasksData }, Date.now());

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useTasks.setState(tasksEmpty());
});

describe('tasks and their reminders', () => {
  it('TODAY-Todo-11 reopening a completed task whose reminder is still ahead schedules the reminder again', () => {
    const rid = A().saveReminder({ title: 'Pay rent', from: '', trigger: 'Time', date: '2026-12-11', time: 19 * 60, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '' });
    const id = A().addTodo({ title: 'Pay rent', reminderId: rid });
    useTasks.setState((s) => ({ reminders: s.reminders.map((r) => (r.id === rid ? { ...r, todoId: id } : r)) }));
    expect(plan()).toHaveLength(1);
    A().toggleTodo(id);
    expect(plan()).toHaveLength(0);
    A().toggleTodo(id);
    const [back] = plan();
    expect(back).toMatchObject({ key: `task:${rid}:at`, title: 'Pay rent' });
  });

  it('TODAY-Todo-11 a reminder whose time has already passed is not scheduled again on reopen', () => {
    const rid = A().saveReminder({ title: 'Pay rent', from: '', trigger: 'Time', date: '2026-12-10', time: 8 * 60, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '', todoId: 'x' });
    const id = A().addTodo({ title: 'Pay rent', reminderId: rid });
    useTasks.setState((s) => ({ reminders: s.reminders.map((r) => (r.id === rid ? { ...r, todoId: id } : r)) }));
    A().toggleTodo(id);
    A().toggleTodo(id);
    expect(plan()).toHaveLength(0);
  });
});

describe('due date display', () => {
  it('TODAY-TodoEdit-17 a due date of 29 February 2028 reads "Tuesday, 29 February"', () => {
    setLocale({ languageTag: 'en-IN', regionCode: 'IN' });
    expect(formatDay('2028-02-29', 'long')).toBe('Tuesday, 29 February');
  });
});
