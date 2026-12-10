import type { Day } from '@/lib/time';
import { useTasks } from './store';

/** Cross-feature entry: Recap "Plan it" adds a task here and removes it on Undo. */
export function addTodo(input: { title: string; project: string; due: Day | null }): string {
  return useTasks.getState().addTodo({ title: input.title, project: input.project, estimateMin: 10, due: input.due });
}
/** Take a task back out (soft delete, its reminder goes with it). */
export function removeTodo(id: string): void {
  useTasks.getState().removeTodo(id);
}
