import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { atMin, dayKey, type Ms } from '@/lib/time';
import type { RecapData } from './store';
import { nextFirst, nextSunday } from './windows';

/** Two pings: the coming Sunday's weekly recap and the 1st's monthly recap. */
export function planRecap(snap: Snap, at: Ms): PingRequest[] {
  const r = snap.recap as RecapData | undefined;
  const prefs = r?.prefs ?? { weeklyMin: 1200, monthlyMin: 540 };
  const today = dayKey(at);
  const out: PingRequest[] = [];
  let sun = nextSunday(today);
  if (today === sun || atMin(today, prefs.weeklyMin) > at) sun = today === sun ? today : sun;
  const wk = atMin(sun, prefs.weeklyMin);
  const weekDay = wk > at ? sun : nextSunday(sun);
  out.push({ key: `recap:week:${weekDay}`, kind: 'recap', ownerId: `week:${weekDay}`, when: { type: 'once', at: atMin(weekDay, prefs.weeklyMin) },
    title: 'Your week just dropped', body: 'See what to fix and what to focus on.', to: 'Report', params: { key: `week:${weekDay}` }, channel: 'digest', quiet: 'respect', exact: false, digest: false });
  const first = nextFirst(today);
  out.push({ key: `recap:month:${first}`, kind: 'recap', ownerId: `month:${first}`, when: { type: 'once', at: atMin(first, prefs.monthlyMin) },
    title: 'Your month just dropped', body: 'See what to fix and what to focus on.', to: 'Report', params: { key: `month:${first}` }, channel: 'digest', quiet: 'respect', exact: false, digest: false });
  return out;
}

registerPlanner('recap', ['recap'], planRecap);
