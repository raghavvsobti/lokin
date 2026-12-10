import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { addDays, atMin, dayKey, weekday, type Ms } from '@/lib/time';
import type { RecapData } from './store';
import { nextFirst, nextSunday } from './windows';

/** Two pings: the coming Sunday's weekly recap and the 1st's monthly recap. */
export function planRecap(snap: Snap, at: Ms): PingRequest[] {
  const r = snap.recap as RecapData | undefined;
  const prefs = r?.prefs ?? { weeklyMin: 1200, monthlyMin: 540 };
  const today = dayKey(at);
  const out: PingRequest[] = [];
  // Sunday before the weekly time still counts as this Sunday. After it, the next one.
  const weekDay = weekday(today) === 6 && atMin(today, prefs.weeklyMin) > at ? today : nextSunday(today);
  out.push({ key: `recap:week:${weekDay}`, kind: 'recap', ownerId: `week:${weekDay}`, when: { type: 'once', at: atMin(weekDay, prefs.weeklyMin) },
    title: 'Your week just dropped', body: 'See what to fix and what to focus on.', to: 'Report', params: { key: `week:${weekDay}` }, channel: 'digest', quiet: 'respect', exact: false, digest: false });
  const first = today.endsWith('-01') && atMin(today, prefs.monthlyMin) > at ? today : nextFirst(today);
  out.push({ key: `recap:month:${first}`, kind: 'recap', ownerId: `month:${first}`, when: { type: 'once', at: atMin(first, prefs.monthlyMin) },
    title: 'Your month just dropped', body: 'See what to fix and what to focus on.', to: 'Report', params: { key: `month:${addDays(first, -1)}` }, channel: 'digest', quiet: 'respect', exact: false, digest: false });
  return out;
}

registerPlanner('recap', ['recap'], planRecap);
