import { Btn, Sheet } from '@/ui';

/**
 * Long press on a habit row. See streak and Edit open the habit. There is no Skip today: a skip would
 * need its own record in the habits store, so it is left out until that exists.
 */
export function HabitSheet({ name, open, onClose, onStreak, onEdit }: { name: string; open: boolean; onClose: () => void; onStreak: () => void; onEdit: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={name}>
      <Btn label="See streak" kind="s" onPress={onStreak} />
      <Btn label="Edit" kind="s" onPress={onEdit} />
    </Sheet>
  );
}
