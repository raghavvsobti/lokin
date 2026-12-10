import { seedId } from '@/lib/id';
import { create, remove, touch, unremove } from '@/lib/record';
import { newId } from '@/lib/id';
import { persisted } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Ms } from '@/lib/time';
import { dueDate, isDoneNow } from './due';
import { migrateTasksV1 } from './legacy';
import { PLACES, type Priority, type Reminder, type Step, type TasksData, type Todo } from './types';

export * from './types';
export { dueDate, isDoneNow } from './due';

/** A fresh install: nothing to do yet. */
export const empty = (): TasksData => ({ todos: [], reminders: [] });

const sid = (slug: string) => seedId('tasks', slug);

/** Sample tasks and reminders from the Todo, TodoEdit and Tasks artboards. */
export function seed(at: Ms): TasksData {
  const t = dayKey(at);
  const step = (slug: string, title: string, done = false): Step => ({ id: sid(slug), title, doneAt: done ? at : null });
  const todo = (slug: string, o: Partial<Todo> & Pick<Todo, 'title' | 'project' | 'due' | 'priority' | 'order'>): Todo => ({
    id: sid(slug), createdAt: at, updatedAt: at, deletedAt: null, estimateMin: null, main: false, steps: [], doneAt: null, reminderId: null, noteId: null, ...o,
  });
  const todos: Todo[] = [
    todo('mumbai', { title: 'Plan Mumbai trip', project: 'Mumbai trip', due: addDays(t, 5), priority: 'High', main: true, order: 0, reminderId: sid('cab'),
      steps: [step('s1', 'Book flight', true), step('s2', 'Book hotel', true), step('s3', 'Print flight ticket'), step('s4', 'Pack bag'), step('s5', 'Book airport cab')] }),
    todo('car', { title: 'Book car service', project: 'Car', estimateMin: 10, due: t, priority: 'Medium', order: 1 }),
    todo('landlord', { title: 'Reply to landlord', project: 'Home', estimateMin: 5, due: t, priority: 'Medium', order: 2 }),
    todo('ticket', { title: 'Print flight ticket', project: 'Mumbai trip', due: addDays(t, 5), priority: 'Medium', order: 3 }),
    todo('shelf', { title: 'Fix balcony shelf', project: 'Home', estimateMin: 60, due: addDays(t, 4), priority: 'Low', order: 4 }),
    todo('nani', { title: 'Send photos to Nani', project: 'Family', due: t, priority: 'Low', doneAt: at, order: 5 }),
  ];
  const base = { createdAt: at, updatedAt: at, deletedAt: null, trigger: 'Time' as const, place: PLACES[0], person: '', repeat: 'Never' as const, nudge: 'None' as const, style: 'Notification' as const, snooze: '10 min' as const, list: 'Home' as const, note: '', source: 'user' as const };
  const rem = (slug: string, o: Partial<Reminder> & Pick<Reminder, 'title' | 'from' | 'date' | 'time'>): Reminder => ({ ...base, id: sid(slug), ...o });
  const reminders: Reminder[] = [
    rem('laundry', { title: 'Take out the laundry', from: '', date: t, time: 18 * 60 }),
    rem('asha', { title: 'Call Asha', from: 'From Squad', date: t, time: null, trigger: 'Person', person: 'Asha', source: 'squad' }),
    rem('vitd', { title: 'Vitamin D', from: 'From Glow, after dinner', date: t, time: 21 * 60, repeat: 'Every day', style: 'Alarm', source: 'medicine' }),
    rem('geyser', { title: 'Switch off the geyser', from: '', date: t, time: 8 * 60, doneOn: t }),
    rem('plants', { title: 'Water the plants', from: 'Every Friday', date: addDays(t, 3), time: 9 * 60, repeat: 'Every week' }),
    rem('gymplan', { title: 'Gym plan ends', from: 'Every year', date: addDays(t, 3), time: 10 * 60, repeat: 'Every year' }),
    rem('cab', { title: 'Airport cab at 4:45 am', from: 'Mumbai trip', date: addDays(t, 6), time: 4 * 60 + 15, list: 'Personal', todoId: sid('mumbai'), source: 'task' }),
    rem('puc', { title: 'Car PUC expires', from: 'From Adulting', date: addDays(t, 18), time: 10 * 60, source: 'expiry' }),
  ];
  return { todos, reminders };
}

export type NewTodo = Partial<Omit<Todo, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>> & { title: string };
export type NewReminder = Omit<Reminder, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string };

type TasksActions = {
  addTodo: (t: NewTodo) => string;
  updateTodo: (id: string, p: Partial<Omit<Todo, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>) => void;
  /** Soft delete the task and its reminder. */
  removeTodo: (id: string) => void;
  /** Undo `removeTodo` within its window. */
  restoreTodo: (id: string) => void;
  /** Done ticks every step. Not done reopens the task and keeps its steps as they were. */
  toggleTodo: (id: string) => boolean;
  /** The last step ticked finishes the task, unticking any step reopens it. */
  toggleStep: (id: string, stepId: string) => void;
  addStep: (id: string, title: string) => void;
  renameStep: (id: string, stepId: string, title: string) => void;
  removeStep: (id: string, stepId: string) => void;
  moveStep: (id: string, from: number, to: number) => void;
  /** Make one task the main quest. Returns the title of the quest it replaced. */
  setMain: (id: string, on: boolean) => string | null;
  saveReminder: (r: NewReminder) => string;
  removeReminder: (id: string) => void;
  restoreReminder: (id: string) => void;
  /** Tick or untick a reminder for today. */
  toggleReminder: (id: string) => boolean;
  /** Move reminders to Done (one-offs) as of today. Returns how many. */
  clearLate: () => number;
  /** Archive tasks done more than 7 days ago. Returns how many. */
  clearDone: () => number;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    tasks: TasksData;
  }
}

const withSteps = (t: Todo, steps: Step[], at: Ms): Todo => {
  const all = steps.length > 0 && steps.every((s) => s.doneAt !== null);
  const doneAt = all ? (t.doneAt ?? at) : steps.length > 0 || t.doneAt === null ? null : t.doneAt;
  return touch(t, { steps, doneAt }, at);
};

export const useTasks = persisted('tasks', {
  version: 2,
  empty,
  seed,
  migrations: { 2: migrateTasksV1 },
  media: (d) => d.reminders.flatMap((r) => (r.photo && typeof r.photo === 'object' ? [r.photo] : [])),
  actions: (set, get): TasksActions => {
    const patchTodo = (id: string, fn: (t: Todo, at: Ms) => Todo) => set((s) => ({ todos: s.todos.map((t) => (t.id === id && t.deletedAt === null ? fn(t, now()) : t)) }));
    return {
      addTodo: (t) => {
        const s = get();
        const order = s.todos.reduce((m, x) => Math.max(m, x.order), -1) + 1;
        const rec = create<Todo>({ project: '', estimateMin: null, due: null, priority: 'Medium', main: false, steps: [], doneAt: null, reminderId: null, noteId: null, order, ...t });
        set({ todos: [...(t.main ? s.todos.map((x) => (x.main && x.deletedAt === null ? touch(x, { main: false }) : x)) : s.todos), rec] });
        return rec.id;
      },
      updateTodo: (id, p) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? touch(t, p) : p.main ? (t.main ? touch(t, { main: false }) : t) : t)) })),
      removeTodo: (id) => {
        const t = get().todos.find((x) => x.id === id);
        if (!t) return;
        const at = now();
        set((s) => ({
          todos: s.todos.map((x) => (x.id === id ? remove(x, at) : x)),
          reminders: s.reminders.map((r) => (r.id === t.reminderId || r.todoId === id ? remove(r, at) : r)),
        }));
      },
      restoreTodo: (id) => {
        const t = get().todos.find((x) => x.id === id);
        if (!t) return;
        const at = now();
        set((s) => ({
          todos: s.todos.map((x) => (x.id === id ? unremove(x, at) : x)),
          reminders: s.reminders.map((r) => (r.id === t.reminderId || r.todoId === id ? unremove(r, at) : r)),
        }));
      },
      toggleTodo: (id) => {
        const t = get().todos.find((x) => x.id === id && x.deletedAt === null);
        if (!t) return false;
        const finishing = t.doneAt === null;
        patchTodo(id, (x, at) => (finishing ? touch(x, { doneAt: at, steps: x.steps.map((s) => (s.doneAt === null ? { ...s, doneAt: at } : s)) }, at) : touch(x, { doneAt: null }, at)));
        return finishing;
      },
      toggleStep: (id, stepId) => patchTodo(id, (t, at) => withSteps(t, t.steps.map((s) => (s.id === stepId ? { ...s, doneAt: s.doneAt === null ? at : null } : s)), at)),
      addStep: (id, title) => patchTodo(id, (t, at) => withSteps(t, [...t.steps, { id: newId(), title, doneAt: null }], at)),
      renameStep: (id, stepId, title) => patchTodo(id, (t, at) => touch(t, { steps: t.steps.map((s) => (s.id === stepId ? { ...s, title } : s)) }, at)),
      removeStep: (id, stepId) => patchTodo(id, (t, at) => withSteps(t, t.steps.filter((s) => s.id !== stepId), at)),
      moveStep: (id, from, to) =>
        patchTodo(id, (t, at) => {
          const steps = [...t.steps];
          const [it] = steps.splice(from, 1);
          if (!it) return t;
          steps.splice(Math.max(0, Math.min(steps.length, to)), 0, it);
          return touch(t, { steps }, at);
        }),
      setMain: (id, on) => {
        const s = get();
        const previous = on ? s.todos.find((t) => t.main && t.id !== id && t.deletedAt === null && t.doneAt === null) : undefined;
        set({ todos: s.todos.map((t) => (t.id === id ? touch(t, { main: on }) : on && t.main ? touch(t, { main: false }) : t)) });
        return previous?.title ?? null;
      },
      saveReminder: (r) => {
        const id = r.id ?? newId();
        const prev = get().reminders.find((x) => x.id === id);
        const { notifIds: _drop, ...clean } = r;
        const rec = prev ? touch(prev, { ...clean }) : create<Reminder>({ source: 'user', ...clean, id });
        set((s) => ({ reminders: prev ? s.reminders.map((x) => (x.id === id ? rec : x)) : [...s.reminders, rec] }));
        return id;
      },
      removeReminder: (id) => set((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? remove(r) : r)) })),
      restoreReminder: (id) => set((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? unremove(r) : r)) })),
      toggleReminder: (id) => {
        const today = dayKey();
        const r = get().reminders.find((x) => x.id === id && x.deletedAt === null);
        if (!r) return false;
        const done = !isDoneNow(r, today);
        set((s) => ({ reminders: s.reminders.map((x) => (x.id === id ? touch(x, { doneOn: done ? today : undefined }) : x)) }));
        return done;
      },
      clearLate: () => {
        const today = dayKey();
        const late = get().reminders.filter((r) => r.deletedAt === null && r.repeat === 'Never' && !isDoneNow(r, today) && dueDate(r, today) < today);
        const ids = new Set(late.map((r) => r.id));
        set((s) => ({ reminders: s.reminders.map((r) => (ids.has(r.id) ? touch(r, { doneOn: today }) : r)) }));
        return late.length;
      },
      clearDone: () => {
        const cutoff = now() - 7 * 864e5;
        const old = get().todos.filter((t) => t.deletedAt === null && t.doneAt !== null && t.doneAt < cutoff);
        const ids = new Set(old.map((t) => t.id));
        const at = now();
        set((s) => ({ todos: s.todos.map((t) => (ids.has(t.id) ? remove(t, at) : t)) }));
        return old.length;
      },
    };
  },
});

export const useTodo = (id: string | undefined) => useTasks((s) => s.todos.find((t) => t.id === id && t.deletedAt === null));
export const useReminder = (id: string | undefined) => useTasks((s) => s.reminders.find((r) => r.id === id && r.deletedAt === null));

export type { Priority, Day };
