import { registry } from '@/lib/registry';
import { useTestClock } from '../../../../test/clock';
import { dueDate, isDoneNow, lateDays, projectsOf, sortOpen } from '../due';
import { migrateTasksV1, v1Seed } from '../legacy';
import { useTasks } from '../store';
import type { Reminder, Todo } from '../types';

const rem = (o: Partial<Reminder>): Reminder => ({
  id: 'r', createdAt: 0, updatedAt: 0, deletedAt: null, title: 'R', from: '', trigger: 'Time', date: '2026-12-10', time: 540, place: '', person: '', repeat: 'Never',
  nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '', ...o,
});
const todo = (o: Partial<Todo>): Todo => ({
  id: 't', createdAt: 0, updatedAt: 0, deletedAt: null, title: 'T', project: '', estimateMin: null, due: null, priority: 'Medium', main: false, steps: [], doneAt: null, reminderId: null, noteId: null, order: 0, ...o,
});

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
});

describe('reminder dates', () => {
  it('TODAY-Tasks-04 a daily reminder ticked today shows Done and is due tomorrow after', () => {
    const r = rem({ repeat: 'Every day', date: '2026-12-01', doneOn: '2026-12-10' });
    expect(isDoneNow(r, '2026-12-10')).toBe(true);
    expect(dueDate(r, '2026-12-10')).toBe('2026-12-11');
    expect(isDoneNow(r, '2026-12-11')).toBe(false);
  });
  it('TODAY-Tasks-05 monthly on 31 Jan goes 28 Feb 2027 then 31 Mar', () => {
    const r = rem({ repeat: 'Every month', date: '2027-01-31', doneOn: '2027-01-31' });
    expect(dueDate(r, '2027-02-01')).toBe('2027-02-28');
    expect(dueDate({ ...r, doneOn: '2027-02-28' }, '2027-03-01')).toBe('2027-03-31');
  });
  it('TODAY-Tasks-06 yearly on 29 Feb 2028 goes to 28 Feb 2029', () => {
    const r = rem({ repeat: 'Every year', date: '2028-02-29', doneOn: '2028-02-29' });
    expect(dueDate(r, '2028-03-01')).toBe('2029-02-28');
  });
  it('TODAY-Tasks-07 due yesterday is one day late, a repeating one never piles up', () => {
    expect(lateDays(rem({ date: '2026-12-09' }), '2026-12-10')).toBe(1);
    const daily = rem({ repeat: 'Every day', date: '2026-11-01' });
    expect(lateDays(daily, '2026-12-10')).toBe(0);
  });
});

describe('todos', () => {
  it('TODAY-Todo-05 sorts overdue, today, tomorrow, no due', () => {
    const list = [todo({ id: 'none', order: 1 }), todo({ id: 'tom', due: '2026-12-11', priority: 'Low', order: 2 }), todo({ id: 'today', due: '2026-12-10', priority: 'High', order: 3 }), todo({ id: 'late', due: '2026-12-01', order: 4 })];
    expect(sortOpen(list, '2026-12-10').map((t) => t.id)).toEqual(['late', 'today', 'tom', 'none']);
  });
  it('TODAY-Todo-07 completing a task ticks every step', () => {
    const s = useTasks.getState();
    const id = s.addTodo({ title: 'Pack', steps: [{ id: 'a', title: 'a', doneAt: 1 }, { id: 'b', title: 'b', doneAt: null }, { id: 'c', title: 'c', doneAt: null }] });
    useTasks.getState().toggleTodo(id);
    const t = useTasks.getState().todos.find((x) => x.id === id)!;
    expect(t.doneAt).not.toBeNull();
    expect(t.steps.every((x) => x.doneAt !== null)).toBe(true);
  });
  it('TODAY-Todo-08 unticking a step reopens a done task', () => {
    const id = useTasks.getState().addTodo({ title: 'Pack', steps: [{ id: 'a', title: 'a', doneAt: null }] });
    useTasks.getState().toggleTodo(id);
    useTasks.getState().toggleStep(id, 'a');
    expect(useTasks.getState().todos.find((x) => x.id === id)!.doneAt).toBeNull();
  });
  it('TODAY-Todo-09 the last step finishes the task', () => {
    const id = useTasks.getState().addTodo({ title: 'Pack', steps: [{ id: 'a', title: 'a', doneAt: 1 }, { id: 'b', title: 'b', doneAt: null }] });
    useTasks.getState().toggleStep(id, 'b');
    expect(useTasks.getState().todos.find((x) => x.id === id)!.doneAt).not.toBeNull();
  });
  it('TODAY-TodoEdit-07 projects Home and home are one entry', () => {
    expect(projectsOf([todo({ project: 'Home' }), todo({ project: 'home' }), todo({ project: 'Car' })])).toEqual(['Home', 'Car']);
  });
  it('TODAY-TodoEdit-12 a new main quest replaces the old one and names it', () => {
    const a = useTasks.getState().addTodo({ title: 'A' });
    const b = useTasks.getState().addTodo({ title: 'B' });
    useTasks.getState().setMain(a, true);
    expect(useTasks.getState().setMain(b, true)).toBe('A');
    const t = useTasks.getState().todos;
    expect(t.find((x) => x.id === a)!.main).toBe(false);
    expect(t.find((x) => x.id === b)!.main).toBe(true);
  });
  it('TODAY-TodoEdit-14 deleting a task soft deletes its reminder, undo restores both', () => {
    const rid = useTasks.getState().saveReminder({ ...rem({ id: undefined }), todoId: undefined } as never);
    const id = useTasks.getState().addTodo({ title: 'X', reminderId: rid });
    useTasks.getState().removeTodo(id);
    expect(useTasks.getState().todos.find((x) => x.id === id)!.deletedAt).not.toBeNull();
    expect(useTasks.getState().reminders.find((x) => x.id === rid)!.deletedAt).not.toBeNull();
    useTasks.getState().restoreTodo(id);
    expect(useTasks.getState().reminders.find((x) => x.id === rid)!.deletedAt).toBeNull();
  });
  it('TODAY-Todo-14 Clear done archives only tasks done over 7 days ago', () => {
    const old = useTasks.getState().addTodo({ title: 'old' });
    const fresh = useTasks.getState().addTodo({ title: 'fresh' });
    const now = Date.now();
    useTasks.setState((s) => ({ todos: s.todos.map((t) => (t.id === old ? { ...t, doneAt: now - 8 * 86_400_000 } : t.id === fresh ? { ...t, doneAt: now - 1000 } : t)) }));
    expect(useTasks.getState().clearDone()).toBe(1);
    const t = useTasks.getState().todos;
    expect(t.find((x) => x.id === old)!.deletedAt).not.toBeNull();
    expect(t.find((x) => x.id === fresh)!.deletedAt).toBeNull();
  });
  it('TODAY-Tasks-08 Clear late moves late one-offs to Done and leaves repeats', () => {
    const one = useTasks.getState().saveReminder({ ...rem({ date: '2026-12-08' }), id: undefined } as never);
    const rep = useTasks.getState().saveReminder({ ...rem({ date: '2026-11-01', repeat: 'Every day' }), id: undefined } as never);
    expect(useTasks.getState().clearLate()).toBe(1);
    const r = useTasks.getState().reminders;
    expect(r.find((x) => x.id === one)!.doneOn).toBeTruthy();
    expect(r.find((x) => x.id === rep)!.doneOn).toBeUndefined();
  });
});

describe('migration', () => {
  it('PLATFORM-Store-03 v1 tasks keep what the user changed and drop the untouched sample', () => {
    const v1 = v1Seed('2026-12-10');
    const edited = { ...v1, todos: [...v1.todos, { id: 'mine', title: 'Mine', project: 'Car', estimate: '20 min', due: '2026-12-12', priority: 'High', main: false, steps: [{ id: 's', title: 'step', done: true }], done: false }] };
    const out = migrateTasksV1(edited as never, { now: 5, dropSeed: true } as never) as unknown as { todos: Todo[]; reminders: Reminder[] };
    const mine = out.todos.find((t) => t.title === 'Mine')!;
    expect(mine.estimateMin).toBe(20);
    expect(mine.steps[0].doneAt).not.toBeNull();
    expect(out.todos.filter((t) => t.title !== 'Mine')).toHaveLength(0);
  });
});

describe('reminder photos', () => {
  it('TODAY-RemindEdit-14 a reminder photo is a stored MediaRef the media sweep keeps', () => {
    const photo = { id: 'p1', path: 'media/tasks/p1.jpg', kind: 'photo' as const, mime: 'image/jpeg', bytes: 10, createdAt: 0 };
    useTasks.getState().saveReminder({ ...rem({ title: 'Bins' }), photo } as never);
    expect(registry.get('tasks')!.mediaRefs().map((r) => r.path)).toEqual(['media/tasks/p1.jpg']);
  });
});
