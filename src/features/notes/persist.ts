import { onStorageError, storage } from '@/lib/storage';
import type { Id } from '@/lib/id';
import { useNotes } from './store';

const KEY = 'lokin.notes';

/**
 * Write the notes store to disk now and say whether the note is really there. The store itself saves
 * 300 ms after a change. This writes at once and reads the value back, so "Saved" is only shown after
 * the write finished and "Not saved" when it failed (storage full, disk error).
 */
export async function persistNotes(id?: Id): Promise<boolean> {
  let failed = false;
  const off = onStorageError((key) => {
    if (key === KEY) failed = true;
  });
  try {
    await storage.flush();
  } catch {
    failed = true;
  } finally {
    off();
  }
  if (failed) return false;
  if (!id) return true;
  const note = useNotes.getState().notes.find((n) => n.id === id);
  if (!note) return true;
  const raw = await storage.get(KEY);
  return raw !== null && raw.includes(`"updatedAt":${note.updatedAt}`);
}
