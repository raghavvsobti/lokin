import { dropSeedStep, persisted, uid } from '@/lib/store';
import { addDays, dayKey, fromKey, today as todayKey } from '@/features/today/dates';

/* ---------- tasks (work to finish, with steps) ---------- */

export type Priority = 'Low' | 'Medium' | 'High';
export const PRIORITIES: readonly Priority[] = ['Low', 'Medium', 'High'];

export type Step = { id: string; title: string; done: boolean };

export type Todo = {
  id: string;
  title: string;
  /** 'Car', 'Home', 'Mumbai trip'. */
  project: string;
  /** '10 min', '1 hour'. */
  estimate: string;
  /** 'YYYY-MM-DD' or null. */
  due: string | null;
  priority: Priority;
  /** The one big task shown as the main quest. */
  main: boolean;
  steps: Step[];
  done: boolean;
  reminderId?: string;
  /** Title of the note it links to. */
  note?: string;
};

/* ---------- reminders (pings by time, place or person) ---------- */

export type Trigger = 'Time' | 'Place' | 'Person';
export const TRIGGERS: readonly Trigger[] = ['Time', 'Place', 'Person'];
export const REPEATS = ['Never', 'Every day', 'Every week', 'Every month', 'Every year'] as const;
export type RepeatR = (typeof REPEATS)[number];
export const NUDGES = ['None', '5 min before', '10 min before', '30 min before', '1 hour before'] as const;
export type Nudge = (typeof NUDGES)[number];
export const STYLES = ['Silent', 'Notification', 'Alarm'] as const;
export type Style = (typeof STYLES)[number];
export const SNOOZES = ['5 min', '10 min', '30 min', '1 hour'] as const;
export type Snooze = (typeof SNOOZES)[number];
export const LISTS = ['Home', 'Work', 'Personal', 'Errands'] as const;
export type List = (typeof LISTS)[number];
export const PLACES = ['When I get home', 'When I get to the office', 'When I get to the gym'] as const;

export type Reminder = {
  id: string;
  title: string;
  /** Where it came from: 'From Squad', 'Mumbai trip'. Shown under the title. */
  from: string;
  trigger: Trigger;
  /** 'YYYY-MM-DD' */
  date: string;
  /** Minutes after midnight, or null for any time that day. */
  time: number | null;
  place: string;
  person: string;
  repeat: RepeatR;
  nudge: Nudge;
  style: Style;
  snooze: Snooze;
  list: List;
  note: string;
  photo?: string;
  /** Day it was ticked, 'YYYY-MM-DD'. */
  doneOn?: string;
  todoId?: string;
  notifIds: string[];
};

/** Next date a reminder is due, rolling repeats forward once ticked. */
export function dueDate(r: Reminder, now = todayKey()): string {
  if (r.repeat === 'Never' || !r.doneOn || r.doneOn < r.date) return r.date;
  let k = r.date;
  for (let i = 0; i < 800 && k <= r.doneOn; i++) {
    const d = fromKey(k);
    if (r.repeat === 'Every day') d.setDate(d.getDate() + 1);
    else if (r.repeat === 'Every week') d.setDate(d.getDate() + 7);
    else if (r.repeat === 'Every month') d.setMonth(d.getMonth() + 1);
    else d.setFullYear(d.getFullYear() + 1);
    k = dayKey(d);
  }
  return r.doneOn === now ? r.doneOn : k;
}

export const isDoneNow = (r: Reminder, now = todayKey()) => !!r.doneOn && (r.repeat === 'Never' || r.doneOn === now);

/* ---------- seed (artboards Todo, TodoEdit, Tasks) ---------- */

type TasksData = { todos: Todo[]; reminders: Reminder[] };

/** A fresh install: nothing to do yet. */
export const empty = (): TasksData => ({ todos: [], reminders: [] });

/** Sample tasks and reminders from the Todo, TodoEdit and Tasks artboards. */
export function seed(): TasksData {
  const t = todayKey();
  const step = (title: string, done = false): Step => ({ id: uid(), title, done });
  const todos: Todo[] = [
    { id: 'mumbai', title: 'Plan Mumbai trip', project: 'Mumbai trip', estimate: '', due: addDays(t, 5), priority: 'High', main: true, note: 'Mumbai trip', done: false,
      steps: [step('Book flight', true), step('Book hotel', true), step('Print flight ticket'), step('Pack bag'), step('Book airport cab')] },
    { id: 'car', title: 'Book car service', project: 'Car', estimate: '10 min', due: t, priority: 'Medium', main: false, steps: [], done: false },
    { id: 'landlord', title: 'Reply to landlord', project: 'Home', estimate: '5 min', due: t, priority: 'Medium', main: false, steps: [], done: false },
    { id: 'ticket', title: 'Print flight ticket', project: 'Mumbai trip', estimate: '', due: addDays(t, 5), priority: 'Medium', main: false, steps: [], done: false },
    { id: 'shelf', title: 'Fix balcony shelf', project: 'Home', estimate: '1 hour', due: addDays(t, 4), priority: 'Low', main: false, steps: [], done: false },
    { id: 'nani', title: 'Send photos to Nani', project: 'Family', estimate: '', due: t, priority: 'Low', main: false, steps: [], done: true },
  ];
  const base = { trigger: 'Time' as Trigger, place: PLACES[0], person: '', repeat: 'Never' as RepeatR, nudge: 'None' as Nudge, style: 'Notification' as Style, snooze: '10 min' as Snooze, list: 'Home' as List, note: '', notifIds: [] };
  const reminders: Reminder[] = [
    { ...base, id: 'laundry', title: 'Take out the laundry', from: '', date: t, time: 18 * 60 },
    { ...base, id: 'asha', title: 'Call Asha', from: 'From Squad', date: t, time: null, trigger: 'Person', person: 'Asha' },
    { ...base, id: 'vitd', title: 'Vitamin D', from: 'From Glow, after dinner', date: t, time: 21 * 60, repeat: 'Every day', style: 'Alarm' },
    { ...base, id: 'geyser', title: 'Switch off the geyser', from: '', date: t, time: 8 * 60, doneOn: t },
    { ...base, id: 'plants', title: 'Water the plants', from: 'Every Friday', date: addDays(t, 3), time: 9 * 60, repeat: 'Every week' },
    { ...base, id: 'gymplan', title: 'Gym plan ends', from: 'Every year', date: addDays(t, 3), time: 10 * 60, repeat: 'Every year' },
    { ...base, id: 'cab', title: 'Airport cab at 4:45 am', from: 'Mumbai trip', date: addDays(t, 6), time: 4 * 60 + 15, list: 'Personal', todoId: 'mumbai' },
    { ...base, id: 'puc', title: 'Car PUC expires', from: 'From Adulting', date: addDays(t, 18), time: 10 * 60 },
  ];
  return { todos, reminders };
}

type TasksActions = {
  addTodo: (t: Omit<Todo, 'id'>) => string;
  updateTodo: (id: string, p: Partial<Todo>) => void;
  removeTodo: (id: string) => void;
  toggleTodo: (id: string) => void;
  toggleStep: (id: string, stepId: string) => void;
  addStep: (id: string, title: string) => void;
  saveReminder: (r: Omit<Reminder, 'id'> & { id?: string }) => string;
  removeReminder: (id: string) => void;
  toggleReminder: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    tasks: TasksData;
  }
}

const withSteps = (t: Todo, steps: Step[]): Todo => ({ ...t, steps, done: steps.length > 0 && steps.every((s) => s.done) });

export const useTasks = persisted('tasks', {
  version: 2,
  empty,
  seed,
  // The v1 seed made up step ids at random and dated everything from install day.
  migrations: { 2: dropSeedStep(seed, empty, ['id', 'due', 'date']) },
  actions: (set): TasksActions => ({
    addTodo: (t) => {
      const id = uid();
      set((s) => ({ todos: [...(t.main ? s.todos.map((x) => ({ ...x, main: false })) : s.todos), { ...t, id }] }));
      return id;
    },
    updateTodo: (id, p) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, ...p } : p.main ? { ...t, main: false } : t)) })),
    removeTodo: (id) => set((s) => ({ todos: s.todos.filter((t) => t.id !== id) })),
    toggleTodo: (id) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),
    toggleStep: (id, stepId) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? withSteps(t, t.steps.map((x) => (x.id === stepId ? { ...x, done: !x.done } : x))) : t)) })),
    addStep: (id, title) => set((s) => ({ todos: s.todos.map((t) => (t.id === id ? withSteps(t, [...t.steps, { id: uid(), title, done: false }]) : t)) })),
    saveReminder: (r) => {
      const id = r.id ?? uid();
      set((s) => ({ reminders: s.reminders.some((x) => x.id === id) ? s.reminders.map((x) => (x.id === id ? { ...r, id } : x)) : [...s.reminders, { ...r, id }] }));
      return id;
    },
    removeReminder: (id) => set((s) => ({ reminders: s.reminders.filter((r) => r.id !== id) })),
    toggleReminder: (id) => {
      const t = todayKey();
      set((s) => ({ reminders: s.reminders.map((r) => (r.id !== id ? r : isDoneNow(r, t) ? { ...r, doneOn: undefined, date: r.repeat !== 'Never' && r.date < t ? t : r.date } : { ...r, doneOn: t })) }));
    },
  }),
});

export const useTodo = (id: string | undefined) => useTasks((s) => s.todos.find((t) => t.id === id));
export const useReminder = (id: string | undefined) => useTasks((s) => s.reminders.find((r) => r.id === id));
