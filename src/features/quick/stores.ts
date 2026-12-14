/**
 * The writes a quick action makes into other features' stores.
 *
 * Contract gap (to report to the coordinator): sips and salon have no `actions.ts` yet, so D10 would
 * have these written on their screens. Until they have one, the three writes live here, in one file.
 * Move each into its feature's `actions.ts` when it exists and delete the disable below.
 */
/* eslint-disable no-restricted-imports */
import { addWater, waterStep } from '@/features/water/actions';
import { DEFAULT_GOAL, useWater } from '@/features/water/store';
import { useSips } from '@/features/sips/store';
import { blankVisit, useSalon } from '@/features/salon/store';
/* eslint-enable no-restricted-imports */
import { stat } from '@/lib/stats';
import { dayKey } from '@/lib/time';

/** A write with the words to say and how to take it back. */
export type Logged = { toast: string; undo: () => void };

/** "1.5" from 1500, without the unit. */
const litreNumber = (ml: number): string => String(Math.round(ml / 50) / 20);

/** Log one glass (or a quarter bottle in bottle mode) now. */
export function logWater(): Logged {
  const state = useWater.getState();
  const step = waterStep(state);
  const entry = addWater(step.ml, 'quickadd', { silent: true });
  const total = stat('water.todayMl') ?? entry.ml;
  const goal = stat('water.goalMl') ?? DEFAULT_GOAL;
  const what = state.mode === 'Bottle' ? 'Quarter bottle' : 'Glass';
  return { toast: `${what} logged. ${litreNumber(total)} of ${litreNumber(goal)} L today.`, undo: () => useWater.getState().remove(entry.id) };
}

/** Log one medium Americano now. */
export function logCoffee(): Logged {
  const cup = useSips.getState().add({ drink: 'Americano', size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null });
  const mg = stat('sips.todayMg') ?? cup.mg;
  return { toast: `Coffee logged. ${mg} mg of caffeine today.`, undo: () => useSips.getState().remove(cup.id) };
}

/** Log a haircut or a beard trim dated today. */
export function logSalon(service: 'Haircut' | 'Beard trim'): Logged {
  const visit = useSalon.getState().save({ ...blankVisit(dayKey()), services: [service] });
  return { toast: `${service} logged for today.`, undo: () => useSalon.getState().remove(visit.id) };
}
