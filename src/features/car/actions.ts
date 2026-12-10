/** What happens when a person logs car work, across features. The store holds data, the planner makes the pings. */
import { markServiceDone } from '@/features/home/actions';
import type { Id } from '@/lib/id';
import { live } from '@/lib/record';
import { dayKey, type Day } from '@/lib/time';
import { currentOdo } from './logic';
import { useCar, type Part, type Visit, type VisitJob } from './store';

export type VisitInput = Omit<Visit, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'jobs'> & { jobs: VisitJob[] };

/** The oil and filter jobs a full service resets, when the person leaves them on. */
export const FULL_SERVICE_PARTS: readonly Part[] = ['Engine oil', 'Oil filter'];

/**
 * Save a visit. Adds a reading when the odometer went up, and marks the car service chore done by
 * kind after a full service. Pings follow from the data, so there is nothing to reschedule.
 */
export function logVisit(input: VisitInput): Id {
  const car = useCar.getState();
  const id = car.addVisit(input);
  const odo = currentOdo(live(car.readings).filter((r) => r.vehicleId === input.vehicleId));
  if (input.odometer > odo) car.addReading(input.vehicleId, input.odometer, dayKey());
  if (input.jobs.some((j) => j.job === 'Full service')) markServiceDone(input.date);
  return id;
}

/** Save an odometer reading for today. */
export function updateOdometer(vehicleId: Id, value: number, on: Day = dayKey()): void {
  useCar.getState().addReading(vehicleId, value, on);
}
