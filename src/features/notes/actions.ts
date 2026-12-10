/**
 * What other features call on notes (spec "Cross-feature contracts"), and the side effects that touch
 * files, which the store itself does not do: removing the files of a note that is gone for good.
 */
import { addTodo } from '@/features/tasks/actions';
import { newId, type Id } from '@/lib/id';
import { removeMedia, type MediaRef } from '@/lib/media';
import { purgeTombstones } from '@/lib/record';
import { DAY_MS, now, type Ms } from '@/lib/time';
import { titleOf } from './format';
import { BIN_DAYS, IDEAS_ID, useNotes } from './store';

/** The files of a note, tombstoned attachments included. */
function filesOf(id: Id): MediaRef[] {
  return useNotes.getState().attachments.filter((a) => a.noteId === id && a.media).map((a) => a.media as MediaRef);
}

/** Delete a note for good: its files first, then the records. Used by Delete forever and the 30 day purge. */
export async function destroyNote(id: Id): Promise<void> {
  const files = filesOf(id);
  useNotes.getState().destroy(id);
  await removeMedia(files).catch(() => undefined);
}

/** Delete every note in the bin for good. Returns how many. */
export function emptyBin(): number {
  const ids = useNotes.getState().notes.filter((n) => n.deletedAt === null && n.binnedAt).map((n) => n.id);
  for (const id of ids) void destroyNote(id);
  return ids.length;
}

/**
 * Remove notes that have been in the bin 30 days or longer, with their files and sketches, then drop
 * tombstones older than 30 days. Runs at app start and once a day, never when a screen opens.
 * @returns how many notes were removed
 */
export function purgeBin(at: Ms = now()): number {
  const s = useNotes.getState();
  const old = s.notes.filter((n) => n.deletedAt === null && n.binnedAt !== null && at - n.binnedAt >= BIN_DAYS * DAY_MS);
  for (const n of old) void destroyNote(n.id);
  useNotes.setState((d) => ({
    notes: purgeTombstones(d.notes, at),
    attachments: purgeTombstones(d.attachments, at),
    sketches: purgeTombstones(d.sketches, at),
    folders: purgeTombstones(d.folders, at),
  }));
  return old.length;
}

/** Quick add: a note whose title is its first line. Ideas go to the system folder Ideas, which always exists. */
export function addQuickNote(text: string, folderId: Id | null = null): Id {
  return useNotes.getState().add({
    folderId,
    blocks: [{ id: newId(), type: 'text', text: text.trim(), style: 'Body', marks: [] }],
  });
}

/** A quick idea. */
export const addIdea = (text: string): Id => addQuickNote(text, IDEAS_ID);

export type TaskMade = { ok: true; taskId: Id; already: boolean } | { ok: false };

/**
 * Make a task from a note: the note's title, the steps of its first checklist (ticked items done) and a
 * back reference. A second call finds the task and does not make another.
 */
export function makeTask(noteId: Id): TaskMade {
  const s = useNotes.getState();
  const note = s.notes.find((n) => n.id === noteId && n.deletedAt === null);
  if (!note) return { ok: false };
  if (note.taskId) return { ok: true, taskId: note.taskId, already: true };
  const check = note.blocks.find((b) => b.type === 'check');
  const at = now();
  const steps = check && check.type === 'check' ? check.items.filter((i) => i.text.trim()).map((i) => ({ id: newId(), title: i.text.trim(), doneAt: i.done ? at : null })) : [];
  const input = { title: titleOf(note), project: '', due: null, steps, noteId: note.id };
  const taskId = addTodo(input as Parameters<typeof addTodo>[0]);
  s.update(note.id, { taskId });
  return { ok: true, taskId, already: false };
}

