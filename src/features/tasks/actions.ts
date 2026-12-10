import { newId } from '@/lib/id';
import type { Day, Min } from '@/lib/time';
import { useTasks } from './store';
import type { ReminderSource, Step } from './types';

/** Cross-feature: add a task. Recap "Plan it", QuickAdd and Notes pass what they have. Returns its id. */
export function addTodo(input: { title: string; project?: string; due?: Day | null; estimateMin?: number | null; steps?: (string | { title: string; doneAt?: number | null })[]; noteId?: string | null }): string {
  const steps: Step[] = (input.steps ?? [])
    .map((x) => (typeof x === 'string' ? { title: x.trim(), doneAt: null } : { title: x.title.trim(), doneAt: x.doneAt ?? null }))
    .filter((x) => x.title)
    .slice(0, 50)
    .map((x) => ({ id: newId(), ...x }));
  return useTasks.getState().addTodo({
    title: input.title.trim().slice(0, 120), project: input.project ?? '', due: input.due ?? null, estimateMin: input.estimateMin ?? null, steps, noteId: input.noteId ?? null,
  });
}

/** Take a task back out (soft delete, its reminder goes with it). */
export function removeTodo(id: string): void {
  useTasks.getState().removeTodo(id);
}

/**
 * Cross-feature: a reminder that rings once at a time of day (QuickAdd "remind me at 6"). It rings
 * through Today's reminders planner like any other. Returns its id.
 */
export function addTimedReminder(input: { title: string; date: Day; time: Min; source?: ReminderSource; sourceId?: string }): string {
  return useTasks.getState().saveReminder({
    title: input.title.trim().slice(0, 120), from: '', trigger: 'Time', date: input.date, time: input.time, place: '', person: '', repeat: 'Never',
    nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '', source: input.source ?? 'user', ...(input.sourceId ? { sourceId: input.sourceId } : {}),
  });
}

/** Undo for `addTimedReminder`. */
export function removeReminder(id: string): void {
  useTasks.getState().removeReminder(id);
}
