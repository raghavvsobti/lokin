import './selectors';
import { inboxAdd } from '@/lib/inbox';
import { addDays, atMin, dayKey, type Day, type Ms } from '@/lib/time';
import { compute } from './compute';
import { gather } from './gather';
import { useRecap } from './store';
import { keyOf, lastMonth, lastSunday, weekEndingOn, type Window } from './windows';

/** The windows that closed on or before `at`, newest first: the last Sunday and the last month. */
export function closedWindows(at: Ms, prefs: { weeklyMin: number; monthlyMin: number }): { w: Window; scheduledFor: Ms }[] {
  const today = dayKey(at);
  const out: { w: Window; scheduledFor: Ms }[] = [];
  const sun = lastSunday(today);
  const endSun = atMin(sun, prefs.weeklyMin) > at ? addDays(sun, -7) : sun;
  out.push({ w: weekEndingOn(endSun), scheduledFor: atMin(endSun, prefs.weeklyMin) });
  const m = lastMonth(today);
  const first = atMin(`${today.slice(0, 7)}-01` as Day, prefs.monthlyMin);
  if (first <= at) out.push({ w: m, scheduledFor: first });
  return out;
}

/**
 * Builds the recaps that came due and have no snapshot yet. Never duplicates, never goes back before
 * the first run, and adds one Inbox item per new snapshot.
 */
export function closePeriods(at: Ms): number {
  const st = useRecap.getState();
  st.setFirstRun(at);
  const first = useRecap.getState().firstRunAt ?? at;
  let added = 0;
  for (const { w, scheduledFor } of closedWindows(at, st.prefs)) {
    if (scheduledFor < first) continue;
    const snap = useRecap.getState().add(compute(gather(w, at, scheduledFor)), w, scheduledFor, at);
    if (!snap) continue;
    added++;
    inboxAdd({ key: `recap:${keyOf(w)}`, fireAt: scheduledFor, kind: 'recap', title: snap.ping.title, body: snap.ping.body, to: 'Report', source: 'app' } as never);
  }
  if (added) useRecap.getState().prune();
  return added;
}
