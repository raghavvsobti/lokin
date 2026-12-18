import { onNotifyAction, registerPlanner, type PingRequest } from '@/lib/notify';

import { logDose } from './actions';
import { addDays, dayKey, eachDay, type Day } from '@/lib/time';

import { courseEnded, live } from './logic';
import type { MedicineData } from './store';

/** Medicine rings in quiet hours, on its own channel, with exact timing (HS-9). One daily request per time. */
export function planMedicine(d: MedicineData | undefined, at: number): PingRequest[] {
  if (!d) return [];
  const today = dayKey(at);
  return live(d.meds).flatMap((m) => {
    if (m.remindTimes.length === 0 || courseEnded(m, today)) return [];
    const skip: Day[] = [];
    if (m.prescribed && m.course) {
      // The engine has no end date, so the days around the course are skipped for the next two months.
      const window = eachDay({ from: today, to: addDays(today, 60) });
      skip.push(...window.filter((x) => x < m.course!.startsOn || x > m.course!.endsOn));
    }
    return m.remindTimes.map((min) => ({
      key: `medicine:${m.id}:${min}`, kind: 'medicine' as const, ownerId: m.id, when: { type: 'daily' as const, min }, skip,
      title: `Time for ${m.name}`, body: m.dose.trim() ? `From your label: ${m.dose.trim()}` : 'From your label. Open to log it.',
      publicTitle: 'Medicine reminder', to: 'Medicine', channel: 'medicine' as const, quiet: 'bypass' as const, exact: true,
      // "Taken" on the notification logs the dose (actions.ts registers it).
      category: 'medicine' as const, params: { med: m.id },
    }));
  });
}

registerPlanner('medicine', ['medicine'], (snap, at) => planMedicine(snap.medicine as MedicineData | undefined, at));

// The "Taken" button on a medicine reminder: one tap logs the dose, with Undo on the toast.
onNotifyAction('medicine', 'taken', (d) => { if (d.params?.med) logDose(d.params.med); });
