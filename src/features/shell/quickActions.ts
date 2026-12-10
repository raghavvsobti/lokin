import { setMeal } from '@/features/glow/actions';
import { slotNow } from '@/features/glow/meals';
// Contract gap (reported to the coordinator): glow has no "meal of this slot" read. Remove the disable when it has.
// eslint-disable-next-line no-restricted-imports
import { useGlow } from '@/features/glow/store';
import { tickHabit } from '@/features/habits/actions';
import { addShop } from '@/features/lists/actions';
import { addIdea, addQuickNote } from '@/features/notes/actions';
import { logCall } from '@/features/squad/actions';
import { addTimedReminder, removeReminder } from '@/features/tasks/actions';
import { addWater } from '@/features/water/actions';
import { reconcile } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { dayKey, minOf, type Ms } from '@/lib/time';
import type { QuickIntent } from './quickParse';

/** A refusal with words for the person, as opposed to a store failing. */
export class QuickError extends Error {}

/** Take back the write a quick add made. */
export type Undo = () => void;

/** Remember a store now and put it back later. One quick add touches one store, so this is exact. */
function rewind(store: string): Undo {
  const entry = registry.get(store as never);
  const before = entry?.snapshot();
  return () => {
    if (entry && before !== undefined) entry.restore(before);
    void reconcile('quickadd-undo').catch(() => undefined);
  };
}

function note(text: string, idea: boolean): Undo {
  const undo = rewind('notes');
  if (idea) addIdea(text);
  else addQuickNote(text);
  return undo;
}

/** The meal slot a food phrase would overwrite, or null. */
export function mealReplaced(): string | null {
  const { slot, day } = slotNow();
  const meal = useGlow.getState().meals.find((m) => m.day === day && m.slot === slot && (m as { deletedAt?: Ms | null }).deletedAt == null && m.food.trim() !== '');
  return meal ? slot : null;
}

/** File the intent where it belongs. Returns how to take it back. Throws when a store refuses. */
export function applyIntent(i: QuickIntent, at: Ms): Undo {
  switch (i.kind) {
    case 'water': {
      const undo = rewind('water');
      addWater(i.ml, 'quickadd', { silent: true });
      return undo;
    }
    case 'squad': {
      if (!i.personId) throw new Error('NO_PERSON');
      const undo = rewind('squad');
      if (logCall(i.personId) === null) throw new Error('NO_PERSON');
      return undo;
    }
    case 'food': {
      const undo = rewind('glow');
      setMeal(slotNow().slot, { place: i.place, food: i.food });
      return undo;
    }
    case 'shopping': {
      const undo = rewind('lists');
      addShop({ name: i.item, aisle: 'Other', qty: 1, source: 'quick' });
      return undo;
    }
    case 'habit': {
      const day = dayKey(at);
      // tickHabit toggles: on a habit already ticked it would untick it. Say so instead.
      if (stat('habits.onDate', { day, habit: i.habitId })) throw new QuickError(`${i.name} is already done today.`);
      tickHabit(i.habitId, day, false);
      return () => tickHabit(i.habitId, day, false);
    }
    case 'idea': return note(i.text, true);
    case 'remind': {
      const id = addTimedReminder({ title: i.text, date: dayKey(i.at), time: minOf(i.at) });
      void reconcile('quickadd').catch(() => undefined);
      return () => {
        removeReminder(id);
        void reconcile('quickadd-undo').catch(() => undefined);
      };
    }
    case 'note': return note(i.text, false);
  }
}
