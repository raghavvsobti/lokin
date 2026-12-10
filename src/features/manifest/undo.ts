import { toast } from '@/ui';

/** How long a delete can be taken back (spec: 10 seconds). */
export const UNDO_MS = 10_000;

/**
 * Shows a toast with Undo. `undo` runs when the user taps it. `commit` runs once the window
 * passes with no Undo, which is when files are freed. Returns a function that commits at once.
 */
export function undoable(message: string, h: { undo: () => void; commit: () => void; ms?: number }): () => void {
  let settled = false;
  const ms = h.ms ?? UNDO_MS;
  const timer = setTimeout(() => {
    if (!settled) { settled = true; h.commit(); }
  }, ms);
  toast(message, {
    ms,
    action: { label: 'Undo', onPress: () => { if (!settled) { settled = true; clearTimeout(timer); h.undo(); } } },
  });
  return () => {
    if (!settled) { settled = true; clearTimeout(timer); h.commit(); }
  };
}
