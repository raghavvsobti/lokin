import { Btn, Sheet } from '@/ui';

/**
 * Long press on a habit row. Skip today leaves the habit out of today without breaking its streak;
 * "Undo skip" brings it back. Nothing to skip once it is ticked, so `skip` is null then.
 */
export function HabitSheet({ name, open, onClose, onStreak, onEdit, skip = null, onSkip }: { name: string; open: boolean; onClose: () => void; onStreak: () => void; onEdit: () => void; skip?: 'skip' | 'undo' | null; onSkip?: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={name}>
      {skip && onSkip ? <Btn label={skip === 'undo' ? 'Undo skip' : 'Skip today'} kind="s" onPress={onSkip} /> : null}
      <Btn label="See streak" kind="s" onPress={onStreak} />
      <Btn label="Edit" kind="s" onPress={onEdit} />
    </Sheet>
  );
}
