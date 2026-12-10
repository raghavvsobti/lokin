import { PING_MIN } from '@/features/care/util';
import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { addDays, atMin, dayKey, type Ms } from '@/lib/time';
import { status } from './logic';
import { PARTS } from './parts';
import type { OdometerReading, Vehicle, Visit } from './store';

type Data = { vehicles: Vehicle[]; readings: OdometerReading[]; visits: Visit[] };

/**
 * One ping per part the person asked about: a week before it is due, or a month before when the date only
 * comes from a guessed pace. A ping that would be in the past rings on the due day instead. Overdue parts get none.
 * Nothing is stored, so every visit and odometer update moves the ping.
 */
export function planCar(d: Data, at: Ms): PingRequest[] {
  const today = dayKey(at);
  return live(d.vehicles).flatMap((vehicle) =>
    PARTS.flatMap((part): PingRequest[] => {
      if (!vehicle.reminders[part]) return [];
      const st = status({ vehicle, readings: live(d.readings).filter((r) => r.vehicleId === vehicle.id), visits: live(d.visits) }, part, today);
      if (!st.last || st.overdue || !st.dueBy) return [];
      const early = atMin(addDays(st.dueBy, st.guessed ? -30 : -7), PING_MIN);
      const when = early > at ? early : atMin(st.dueBy, PING_MIN);
      if (when <= at) return [];
      return [{
        key: `car:${vehicle.id}:${part}`, kind: 'car', ownerId: vehicle.id, when: { type: 'once', at: when },
        title: `${vehicle.name}: ${part} due`, body: st.dueLine, to: 'CarPart', params: { id: part },
      }];
    }),
  );
}

registerPlanner('car', ['car'], (snap, at) => planCar((snap.car as Data | undefined) ?? { vehicles: [], readings: [], visits: [] }, at));
