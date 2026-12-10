import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { addDays, dayKey, parseDay, type Ms } from '@/lib/time';
import { dayIn, firstName, wishOf } from './logic';
import type { SquadData } from './store';

/** Wish pings for every birthday (9 pm the evening before, 12 am, 8 am) and a call ping on the day a call is due. */
export function planSquad(s: SquadData, at: Ms): PingRequest[] {
  const out: PingRequest[] = [];
  const year = Number(dayKey(at).slice(0, 4));
  for (const p of live(s.people)) {
    const n = firstName(p.name);
    if (p.birthday) {
      const common = { kind: 'wish' as const, ownerId: p.id, to: 'Midnight', params: { id: p.id }, quiet: 'bypass' as const, exact: true };
      const pub = 'Birthday';
      const { m, d, feb29 } = p.birthday;
      const tz = p.tz;
      out.push({ ...common, key: `wish:${p.id}:mid`, when: { type: 'yearly', month: m + 1, day: d, min: 0, feb29, tz }, title: `${n}’s birthday is at midnight`, body: 'Check your wish.', publicTitle: pub });
      const eve = parseDay(addDays(dayIn(p.birthday, year), -1));
      out.push({ ...common, key: `wish:${p.id}:eve`, when: { type: 'yearly', month: eve.m, day: eve.d, min: 21 * 60, tz }, title: `${n}’s birthday is at midnight`, body: 'Check your wish.', publicTitle: pub });
      const wished = p.wishedYear === year;
      out.push({
        ...common, key: `wish:${p.id}:am`, when: { type: 'yearly', month: m + 1, day: d, min: 8 * 60, feb29, tz },
        skip: wished ? [dayIn(p.birthday, year)] : undefined, title: `Wish ${n} yet?`, body: wishOf(p), publicTitle: pub,
      });
    }
    if (p.nudgeAt != null && p.nudgeAt > at) {
      out.push({ key: `wish:${p.id}:nudge`, kind: 'wish', ownerId: p.id, when: { type: 'once', at: p.nudgeAt }, title: `Wish ${n} yet?`, body: wishOf(p), publicTitle: 'Birthday', to: 'Midnight', params: { id: p.id }, quiet: 'bypass', exact: true });
    }
  }
  return out;
}

registerPlanner('squad', ['squad'], (snap, at) => planSquad(snap.squad as SquadData, at));
