import { useGlow, type MealSlot } from './store';

/** Writes (or updates) the meal of the slot the card shows. QuickAdd calls this. */
export function setMeal(slot: MealSlot, p: { place?: 'Eating in' | 'Eating out' | 'Other'; food?: string }): void {
  useGlow.getState().setMeal(slot, p);
}
