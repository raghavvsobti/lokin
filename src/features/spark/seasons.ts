/**
 * Seasons: a date table for 2026 to 2028. Each season has a quest and one look that can only be bought
 * while it is on. Dates for the moving festivals are the usual calendar dates and may move by a day.
 * A season opens `LEAD` days before its first date, so the quest can be started early.
 */
import { addDays, type Day } from '@/lib/time';

export type SeasonId = 'newyear' | 'holi' | 'ramadan' | 'eid' | 'diwali' | 'christmas';

export type SeasonInfo = { id: SeasonId; name: string; /** The look only sold in this season. */ look: string; quest: number; reward: number };

export const SEASONS: Record<SeasonId, SeasonInfo> = {
  newyear: { id: 'newyear', name: 'New Year', look: 'confetti:fireworks', quest: 20, reward: 100 },
  holi: { id: 'holi', name: 'Holi', look: 'confetti:colours', quest: 10, reward: 75 },
  ramadan: { id: 'ramadan', name: 'Ramadan', look: 'confetti:lanterns', quest: 25, reward: 100 },
  eid: { id: 'eid', name: 'Eid', look: 'confetti:crescents', quest: 5, reward: 50 },
  diwali: { id: 'diwali', name: 'Diwali', look: 'confetti:diyas', quest: 10, reward: 75 },
  christmas: { id: 'christmas', name: 'Christmas', look: 'confetti:snow', quest: 8, reward: 50 },
};

/** One run of a season: its first and last day. */
export type Run = { id: SeasonId; from: Day; to: Day };

/** Days a season opens before its first date. */
export const LEAD = 7;

export const RUNS: readonly Run[] = [
  { id: 'newyear', from: '2025-12-20', to: '2026-01-05' },
  { id: 'ramadan', from: '2026-02-18', to: '2026-03-19' },
  { id: 'holi', from: '2026-03-03', to: '2026-03-05' },
  { id: 'eid', from: '2026-03-20', to: '2026-03-22' },
  { id: 'diwali', from: '2026-11-06', to: '2026-11-10' },
  { id: 'christmas', from: '2026-12-22', to: '2026-12-26' },
  { id: 'newyear', from: '2026-12-20', to: '2027-01-05' },
  { id: 'ramadan', from: '2027-02-08', to: '2027-03-09' },
  { id: 'eid', from: '2027-03-10', to: '2027-03-12' },
  { id: 'holi', from: '2027-03-21', to: '2027-03-23' },
  { id: 'diwali', from: '2027-10-27', to: '2027-10-31' },
  { id: 'christmas', from: '2027-12-22', to: '2027-12-26' },
  { id: 'newyear', from: '2027-12-20', to: '2028-01-05' },
  { id: 'ramadan', from: '2028-01-28', to: '2028-02-26' },
  { id: 'eid', from: '2028-02-27', to: '2028-02-29' },
  { id: 'holi', from: '2028-03-10', to: '2028-03-12' },
  { id: 'diwali', from: '2028-10-15', to: '2028-10-19' },
  { id: 'christmas', from: '2028-12-22', to: '2028-12-26' },
  { id: 'newyear', from: '2028-12-20', to: '2029-01-05' },
];

/** A season that is on, with the day it opened and the key its quest is paid under. */
export type LiveSeason = SeasonInfo & { from: Day; opens: Day; to: Day; key: string; label: string };

/** Month names for "Jan 5". */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayLabel = (d: Day): string => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;

/** Every season that is on a day. The one ending soonest comes first. */
export function liveSeasons(day: Day): LiveSeason[] {
  return RUNS.filter((r) => day >= addDays(r.from, -LEAD) && day <= r.to)
    .sort((a, b) => (a.to < b.to ? -1 : a.to > b.to ? 1 : 0))
    .map((r) => ({ ...SEASONS[r.id], from: r.from, opens: addDays(r.from, -LEAD), to: r.to, key: `${r.id}:${r.from}`, label: `Tick ${SEASONS[r.id].quest} habits before ${dayLabel(addDays(r.to, 0))}` }));
}

/** Is a season on this day? */
export const isSeasonOn = (id: string, day: Day): boolean => liveSeasons(day).some((s) => s.id === id);
