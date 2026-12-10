import { defineStat, registerStats } from '@/lib/stats';
import { live } from '@/lib/record';
import { dayKey } from '@/lib/time';
import { allStatus, SHORT, type PartStatus } from './logic';
import type { OdometerReading, Vehicle, Visit } from './store';

/** A part that is due or overdue. */
export type DuePart = { vehicleId: string; part: string; left: string; overdue: boolean };
/** What Adulting and Stash show about the car. */
export type CarSummary = { vehicleId: string; name: string; logged: boolean; due: number; top: string | null };

declare module '@/lib/stats' {
  interface StatMap {
    'car.partsDue': { arg: void; value: DuePart[] };
    'car.nextService': { arg: void; value: { part: string; line: string } };
    'car.summary': { arg: void; value: CarSummary };
  }
}

type Data = { vehicles: Vehicle[]; readings: OdometerReading[]; visits: Visit[] };
const NONE: Data = { vehicles: [], readings: [], visits: [] };

function logged(d: Data, today: string): { vehicle: Vehicle; parts: PartStatus[] } | null {
  const vehicle = live(d.vehicles)[0];
  if (!vehicle) return null;
  const parts = allStatus({ vehicle, readings: live(d.readings).filter((r) => r.vehicleId === vehicle.id), visits: live(d.visits) }, today).filter((p) => p.last);
  return { vehicle, parts: parts.sort((a, b) => b.urgency - a.urgency) };
}

const lineOf = (p: PartStatus) => (p.overdue ? `${SHORT[p.part]} overdue` : `${SHORT[p.part]} due in ${p.left.replace(/ left$/, '')}`);

registerStats([
  defineStat({
    id: 'car.partsDue',
    needs: ['car'],
    fn: (s, at) => {
      const l = logged((s.car as Data | undefined) ?? NONE, dayKey(at));
      return l ? l.parts.filter((p) => p.due).map((p) => ({ vehicleId: l.vehicle.id, part: p.part, left: p.left, overdue: p.overdue })) : [];
    },
  }),
  defineStat({
    id: 'car.nextService',
    needs: ['car'],
    fn: (s, at) => {
      const top = logged((s.car as Data | undefined) ?? NONE, dayKey(at))?.parts[0];
      return top ? { part: top.part, line: lineOf(top) } : null;
    },
  }),
  defineStat({
    id: 'car.summary',
    needs: ['car'],
    fn: (s, at) => {
      const l = logged((s.car as Data | undefined) ?? NONE, dayKey(at));
      if (!l) return null;
      return { vehicleId: l.vehicle.id, name: l.vehicle.name, logged: l.parts.length > 0, due: l.parts.filter((p) => p.due).length, top: l.parts[0] ? lineOf(l.parts[0]) : null };
    },
  }),
]);
