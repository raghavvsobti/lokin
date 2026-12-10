import { formatTime } from '@/lib/format';
import { addDays, dayKey, minOf, now, type Day, type Min, type Ms } from '@/lib/time';

import type { MealSlot } from './store';

/** Default meal times: 8:30 am, 1:30 pm, 5 pm, 8:30 pm. */
export const MEAL_MIN: Record<MealSlot, Min> = { Breakfast: 510, Lunch: 810, Snacks: 1020, Dinner: 1230 };

/**
 * The slot the meal card shows. Breakfast until 11, Lunch until 4 pm, Snacks until 7 pm, then Dinner.
 * From midnight to 5 am it is last night's Dinner on yesterday's date.
 */
export function slotNow(at: Ms = now()): { slot: MealSlot; day: Day; min: Min; time: string } {
  const m = minOf(at);
  const today = dayKey(at);
  let slot: MealSlot = 'Dinner';
  let day = today;
  if (m < 5 * 60) day = addDays(today, -1);
  else if (m < 11 * 60) slot = 'Breakfast';
  else if (m < 16 * 60) slot = 'Lunch';
  else if (m < 19 * 60) slot = 'Snacks';
  return { slot, day, min: MEAL_MIN[slot], time: formatTime(MEAL_MIN[slot]) };
}
