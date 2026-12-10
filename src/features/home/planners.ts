import { PING_MIN, everyLine, fullDay } from '@/features/care/util';
import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { atMin, type Ms } from '@/lib/time';
import { nextDue } from './logic';
import type { Chore } from './store';

/** One ping per chore, on the day worked out when it was saved or marked done. */
export function planHome(chores: readonly Chore[], at: Ms): PingRequest[] {
  return live(chores).flatMap((c): PingRequest[] => {
    if (!c.pingDay) return [];
    const when = atMin(c.pingDay, c.remindMin ?? PING_MIN);
    if (when <= at) return [];
    return [{
      key: `home:${c.id}:due`, kind: 'home', ownerId: c.id, when: { type: 'once', at: when },
      title: `${c.name} is due`, body: `${everyLine(c.everyMonths)}. Due ${fullDay(nextDue(c))}.`, to: 'Home',
    }];
  });
}

registerPlanner('home', ['home'], (snap, at) => planHome((snap.home as { chores: Chore[] } | undefined)?.chores ?? [], at));
