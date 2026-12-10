import { PING_MIN } from '@/features/care/util';
import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { addDays, atMin, dayKey, type Ms } from '@/lib/time';
import { buysOf, level, leftLine, pingDay, priceText, SNOOZE_DAYS } from './logic';
import type { Purchase, Supply } from './store';

/** One ping where an item reaches its remind level, then two repeats two days apart. A new buy resets them. */
export function planSupplies(items: readonly Supply[], purchases: readonly Purchase[], at: Ms): PingRequest[] {
  const today = dayKey(at);
  return live(items).flatMap((s): PingRequest[] => {
    const buys = buysOf(purchases, s.id);
    const base = pingDay(s, buys[0]);
    if (!base) return [];
    const last = buys[0];
    const paid = [last.price ? priceText(last.price) : '', last.store ? `at ${last.store}` : ''].filter(Boolean).join(' ');
    return SNOOZE_DAYS.flatMap((n): PingRequest[] => {
      const when = atMin(addDays(base, n), PING_MIN);
      if (when <= at) return [];
      // The body says how much is left on the day it rings, not on the day it was planned.
      const l = level(s, buys, addDays(base, n) > today ? addDays(base, n) : today);
      return [{
        key: `refill:${s.id}:${n}`, kind: 'refill', ownerId: s.id, when: { type: 'once', at: when },
        title: `Refill radar: ${s.name}`, body: `${l.daysLeft > 0 ? `${leftLine(l)} left` : 'Ran out'}.${paid ? ` Last time ${paid}.` : ''}`,
        to: 'SupplyItem', params: { id: s.id },
      }];
    });
  });
}

registerPlanner('supplies', ['supplies'], (snap, at) => {
  const d = snap.supplies as { items: Supply[]; purchases: Purchase[] } | undefined;
  return planSupplies(d?.items ?? [], d?.purchases ?? [], at);
});
