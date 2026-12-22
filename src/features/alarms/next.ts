import { nextOccurrence } from '@/lib/notify/expand';
import type { Ms } from '@/lib/time';

import { planAlarms } from './planners';
import type { Alarm, AlarmsData } from './store';

/** The next alarm that rings at a time, and when. Null when none is on. Interval and streak saver alarms are left out: they are pings. */
export function nextRing(data: AlarmsData, at: Ms): { alarm: Alarm; at: Ms } | null {
  let best: { alarm: Alarm; at: Ms } | null = null;
  for (const r of planAlarms({ alarms: data }, at)) {
    if (!r.key.endsWith(':ring')) continue;
    const o = nextOccurrence(r, at);
    const alarm = data.alarms.find((a) => a.id === r.ownerId);
    if (o && alarm && (!best || o.at < best.at)) best = { alarm, at: o.at };
  }
  return best;
}

/** `in 6 h 20 min`, `in 4 min`, `in 2 days`. */
export function inWords(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  if (h >= 48) return `in ${Math.floor(h / 24)} days`;
  return min % 60 ? `in ${h} h ${min % 60} min` : `in ${h} h`;
}
