import { formatMoney, formatTime, plural } from '@/lib/format';
import { addDays, atMin, diffDays, type Day, type Min, type Ms } from '@/lib/time';

import { CUT_SERVICES, type Visit } from './store';

const live = (v: readonly Visit[]) => v.filter((x) => x.deletedAt === null);

/** Newest first. The store never assumes an order (GLOW Salon R3). */
export const sortedVisits = (visits: readonly Visit[]): Visit[] =>
  live(visits).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

/** The due day of a visit: its date plus `repeatWeeks` weeks, by calendar days. */
export const dueDate = (v: Pick<Visit, 'date' | 'repeatWeeks'>): Day => addDays(v.date, v.repeatWeeks * 7);

/** The newest visit that includes a cut, and when the next one is due. Null when there is no such visit. */
export function nextVisit(visits: readonly Visit[], today: Day): { last: Visit; due: Day; since: number; inDays: number } | null {
  const last = sortedVisits(visits).find((v) => v.services.some((s) => (CUT_SERVICES as readonly string[]).includes(s)));
  if (!last) return null;
  const due = dueDate(last);
  return { last, due, since: diffDays(last.date, today), inDays: diffDays(today, due) };
}

/** `In 6 days`, `Today`, `3 days late`. */
export function whenText(inDays: number): string {
  if (inDays === 0) return 'Today';
  return inDays > 0 ? `In ${plural(inDays, 'day')}` : `${plural(-inDays, 'day')} late`;
}

/** `You go every 4 weeks. Last one 22 days ago` */
export const everyText = (n: { last: Visit; since: number }): string =>
  `You go every ${plural(n.last.repeatWeeks, 'week')}. Last one ${n.since === 0 ? 'today' : `${plural(n.since, 'day')} ago`}`;

function mostRecentCommon(values: { v: string; at: string }[]): string {
  const tally = new Map<string, { n: number; at: string }>();
  for (const { v, at } of values) {
    if (!v.trim()) continue;
    const row = tally.get(v) ?? { n: 0, at: '' };
    row.n += 1;
    if (at > row.at) row.at = at;
    tally.set(v, row);
  }
  return [...tally.entries()].sort((a, b) => b[1].n - a[1].n || b[1].at.localeCompare(a[1].at))[0]?.[0] ?? '';
}

/** The go-to place and barber from the last 10 visits. A tie goes to the most recent. */
export function goTo(visits: readonly Visit[]): { place: string; barber: string } {
  const last = sortedVisits(visits).slice(0, 10);
  return {
    place: mostRecentCommon(last.map((v) => ({ v: v.place, at: v.date }))),
    barber: mostRecentCommon(last.map((v) => ({ v: v.barber, at: v.date }))),
  };
}

/** `Fade, beard trim` */
export const servicesText = (v: Pick<Visit, 'services'>): string => v.services.map((x, i) => (i ? x.toLowerCase() : x)).join(', ');
/** `Imran, Kut Kings` */
export const whoText = (v: Pick<Visit, 'place' | 'barber'>): string => [v.barber, v.place].filter(Boolean).join(', ');

/** Text for "Copy for next visit". */
export const copyText = (v: Visit): string =>
  [`Same as last time, please: ${v.exactText || servicesText(v)}`, `Services: ${v.services.join(', ')}.`, v.products ? `Products: ${v.products}.` : '', whoText(v) ? `Last done by ${whoText(v)}.` : '']
    .filter(Boolean).join('\n');

/** The spoken row: "17 November. Fade, beard trim. Imran, Kut Kings. 650 rupees". */
export const rowLabel = (v: Visit, dayText: string): string =>
  [dayText, servicesText(v), whoText(v), v.price ? formatMoney(v.price) : ''].filter(Boolean).join('. ');

/** The reminder: one shot on the due day at the reminder time. Past or no cut visit plans nothing. */
export function planSalon(d: { visits: readonly Visit[]; reminderOn: boolean; reminderTime: Min }, at: Ms, today: Day): { at: Ms; body: string } | null {
  if (!d.reminderOn) return null;
  const n = nextVisit(d.visits, today);
  if (!n) return null;
  const when = atMin(n.due, d.reminderTime);
  if (when <= at) return null;
  const was = servicesText(n.last).split(',')[0];
  return { at: when, body: `Haircut day. Last time: ${was}${n.last.place ? ` at ${n.last.place}` : ''}.` };
}

export type ReminderState = 'off' | 'on' | 'overdue';

/** What the Remind me button shows. */
export function reminderState(d: { reminderOn: boolean }, n: { inDays: number } | null): ReminderState {
  if (n && n.inDays < 0) return 'overdue';
  return d.reminderOn ? 'on' : 'off';
}

export const timeLabel = (m: Min): string => formatTime(m);
