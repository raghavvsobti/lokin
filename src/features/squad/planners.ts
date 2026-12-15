import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { addDays, atMin, dayKey, parseDay, type Ms } from '@/lib/time';
import { callDue, type Tone } from '@/features/nudges/tone';
import { nothingTicked, toneOf } from '@/features/nudges/read';
import { dayIn, daysUntil, daysSinceCall, dueIn, firstName, wishOf } from './logic';
import type { Birthday, SquadData } from './store';

/** True when the evening before moves between years (a 29 February birthday, or 1 March after a leap day). */
const eveMoves = (b: Birthday) => (b.m === 1 && b.d === 29) || (b.m === 2 && b.d === 1);

/** Call-due pings ring at 6 pm on the day the call falls due. */
export const CALL_MIN = 18 * 60;

/**
 * Wish pings for every birthday (9 pm the evening before, 12 am, 8 am unless the user already wished)
 * and a `squad` ping on the day a keep-in-touch call falls due.
 */
export function planSquad(s: SquadData, at: Ms, tone: Tone = 'Gentle', savageOk = false): PingRequest[] {
  const out: PingRequest[] = [];
  for (const p of live(s.people)) {
    const n = firstName(p.name);
    if (p.birthday) {
      const b = p.birthday;
      const tz = p.tz;
      const common = { kind: 'wish' as const, ownerId: p.id, to: 'Midnight', params: { id: p.id }, quiet: 'bypass' as const, exact: true, publicTitle: 'Birthday' };
      out.push({ ...common, key: `wish:${p.id}:mid`, when: { type: 'yearly', month: b.m + 1, day: b.d, min: 0, feb29: b.feb29, tz }, title: `It’s ${n}’s birthday`, body: wishOf(p) });
      const eveTitle = { title: `${n}’s birthday is at midnight`, body: 'Check your wish.' };
      if (eveMoves(b)) {
        // The day before differs by year, so ring once for the next birthday. The engine re-plans after it.
        const today = dayKey(at, tz);
        let bday = addDays(today, daysUntil(b, today));
        let eve = atMin(addDays(bday, -1), 21 * 60, tz);
        if (eve <= at) {
          bday = dayIn(b, Number(bday.slice(0, 4)) + 1);
          eve = atMin(addDays(bday, -1), 21 * 60, tz);
        }
        out.push({ ...common, key: `wish:${p.id}:eve`, when: { type: 'once', at: eve }, ...eveTitle });
      } else {
        const eve = parseDay(addDays(dayIn(b, 2001), -1));
        out.push({ ...common, key: `wish:${p.id}:eve`, when: { type: 'yearly', month: eve.m, day: eve.d, min: 21 * 60, tz }, ...eveTitle });
      }
      out.push({
        ...common, key: `wish:${p.id}:am`, when: { type: 'yearly', month: b.m + 1, day: b.d, min: 8 * 60, feb29: b.feb29, tz },
        skip: p.wishedYear ? [dayIn(b, p.wishedYear)] : undefined, title: `Wish ${n} yet?`, body: wishOf(p),
      });
    }
    if (p.nudgeAt != null && p.nudgeAt > at) {
      out.push({ key: `wish:${p.id}:nudge`, kind: 'wish', ownerId: p.id, when: { type: 'once', at: p.nudgeAt }, title: `Wish ${n} yet?`, body: wishOf(p), publicTitle: 'Birthday', to: 'Midnight', params: { id: p.id }, quiet: 'bypass', exact: true });
    }
    if (p.everyDays) {
      const today = dayKey(at);
      const due = dueIn(p, s.calls, p.id, today);
      // One ping on the day the call falls due. An overdue call does not nag every day.
      if (due != null && due >= 0) {
        const ring = atMin(addDays(today, due), CALL_MIN);
        if (ring > at) {
          // The ring is today and nothing is ticked: Savage may speak. Any other day it reads as Cheeky.
          const text = callDue(tone, { name: n, since: daysSinceCall(s.calls, p.id, today), every: p.everyDays, savage: savageOk && due === 0 });
          out.push({
            key: `squad:${p.id}:call`, kind: 'squad', ownerId: p.id, when: { type: 'once', at: ring },
            title: text.title, body: text.body, to: 'Person', params: { id: p.id },
          });
        }
      }
    }
  }
  return out;
}

registerPlanner('squad', ['squad', 'nudges', 'habits', 'today'], (snap, at) => planSquad(snap.squad as SquadData, at, toneOf(snap), nothingTicked(snap, at)));
