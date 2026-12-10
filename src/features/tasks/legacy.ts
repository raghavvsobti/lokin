/** The tasks store as apk-141bb7b saved it (version 1), its first run sample, and the step to version 2. Frozen. */
import { dropSeedStep } from '@/lib/store';
import type { MigrateCtx } from '@/lib/store';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';
import type { Raw } from '@/lib/deep';
import type { Reminder, RepeatR, Style, Todo, Trigger, Nudge, Snooze, List } from './types';

type V1Step = { id: string; title: string; done: boolean };
type V1Todo = { id: string; title: string; project: string; estimate: string; due: string | null; priority: 'Low' | 'Medium' | 'High'; main: boolean; steps: V1Step[]; done: boolean; reminderId?: string; note?: string };
type V1Reminder = Omit<Reminder, 'createdAt' | 'updatedAt' | 'deletedAt'>;
export type V1Tasks = { todos: V1Todo[]; reminders: V1Reminder[] };

const PLACE0 = 'When I get home';

/** The first run sample of apk-141bb7b, dated from `today`. */
export function v1Seed(today: Day = dayKey()): V1Tasks {
  const t = today;
  const step = (title: string, done = false): V1Step => ({ id: 'step', title, done });
  const todos: V1Todo[] = [
    { id: 'mumbai', title: 'Plan Mumbai trip', project: 'Mumbai trip', estimate: '', due: addDays(t, 5), priority: 'High', main: true, note: 'Mumbai trip', done: false,
      steps: [step('Book flight', true), step('Book hotel', true), step('Print flight ticket'), step('Pack bag'), step('Book airport cab')] },
    { id: 'car', title: 'Book car service', project: 'Car', estimate: '10 min', due: t, priority: 'Medium', main: false, steps: [], done: false },
    { id: 'landlord', title: 'Reply to landlord', project: 'Home', estimate: '5 min', due: t, priority: 'Medium', main: false, steps: [], done: false },
    { id: 'ticket', title: 'Print flight ticket', project: 'Mumbai trip', estimate: '', due: addDays(t, 5), priority: 'Medium', main: false, steps: [], done: false },
    { id: 'shelf', title: 'Fix balcony shelf', project: 'Home', estimate: '1 hour', due: addDays(t, 4), priority: 'Low', main: false, steps: [], done: false },
    { id: 'nani', title: 'Send photos to Nani', project: 'Family', estimate: '', due: t, priority: 'Low', main: false, steps: [], done: true },
  ];
  const base = { trigger: 'Time' as Trigger, place: PLACE0, person: '', repeat: 'Never' as RepeatR, nudge: 'None' as Nudge, style: 'Notification' as Style, snooze: '10 min' as Snooze, list: 'Home' as List, note: '', notifIds: [] as string[] };
  const reminders = [
    { ...base, id: 'laundry', title: 'Take out the laundry', from: '', date: t, time: 18 * 60 },
    { ...base, id: 'asha', title: 'Call Asha', from: 'From Squad', date: t, time: null, trigger: 'Person' as Trigger, person: 'Asha' },
    { ...base, id: 'vitd', title: 'Vitamin D', from: 'From Glow, after dinner', date: t, time: 21 * 60, repeat: 'Every day' as RepeatR, style: 'Alarm' as Style },
    { ...base, id: 'geyser', title: 'Switch off the geyser', from: '', date: t, time: 8 * 60, doneOn: t },
    { ...base, id: 'plants', title: 'Water the plants', from: 'Every Friday', date: addDays(t, 3), time: 9 * 60, repeat: 'Every week' as RepeatR },
    { ...base, id: 'gymplan', title: 'Gym plan ends', from: 'Every year', date: addDays(t, 3), time: 10 * 60, repeat: 'Every year' as RepeatR },
    { ...base, id: 'cab', title: 'Airport cab at 4:45 am', from: 'Mumbai trip', date: addDays(t, 6), time: 4 * 60 + 15, list: 'Personal' as List, todoId: 'mumbai' },
    { ...base, id: 'puc', title: 'Car PUC expires', from: 'From Adulting', date: addDays(t, 18), time: 10 * 60 },
  ] as V1Reminder[];
  return { todos, reminders };
}

const emptyV1 = (): V1Tasks => ({ todos: [], reminders: [] });

/** The v1 seed made up step ids and dated everything from install day: rows match on content alone. */
const dropSample = dropSeedStep(() => v1Seed() as unknown as Raw, () => emptyV1() as unknown as Raw, ['id', 'due', 'date', 'doneOn', 'notifIds']);

/** '10 min' to 10, '1 hour' to 60, '' to null. */
export function estimateMinutes(text: string): number | null {
  const m = /^(\d+)\s*(min|hour|hours|h)?$/i.exec(text.trim());
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] && /^h/i.test(m[2]) ? n * 60 : n;
}

/** v1 to v2: drop the untouched sample, give every row the record fields, `done` becomes `doneAt`, `estimate` becomes minutes. */
export function migrateTasksV1(old: Raw, ctx: MigrateCtx): Raw {
  const kept = dropSample(old, ctx) as unknown as Partial<V1Tasks>;
  const at: Ms = ctx.now;
  const todos: Todo[] = (kept.todos ?? []).map((t, i) => ({
    id: t.id, createdAt: at, updatedAt: at, deletedAt: null,
    title: t.title, project: t.project ?? '', estimateMin: estimateMinutes(t.estimate ?? ''), due: t.due ?? null, priority: t.priority ?? 'Medium', main: !!t.main,
    steps: (t.steps ?? []).map((s) => ({ id: s.id, title: s.title, doneAt: s.done ? at : null })),
    doneAt: t.done ? at : null, reminderId: t.reminderId ?? null, noteId: null, order: i,
  }));
  const reminders: Reminder[] = (kept.reminders ?? []).map((r) => {
    const { notifIds: _n, photo, ...rest } = r as V1Reminder & { createdAt?: number; photo?: unknown };
    // A v1 photo was a picker cache path, not a stored file: keep the text, never pretend it is a MediaRef.
    const photoUri = typeof photo === 'string' && photo ? { photoUri: photo } : {};
    return { ...rest, ...photoUri, createdAt: at, updatedAt: at, deletedAt: null, source: rest.todoId ? 'task' : 'user' } as Reminder;
  });
  return { todos, reminders } as unknown as Raw;
}
