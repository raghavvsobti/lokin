import { addDays, dayKey, startOfWeek, type Day, type Min, type Ms } from '@/lib/time';

/**
 * The Glow "This week" card. Pure: every number comes from what the caller passes in, and a stat with no data
 * is left out instead of shown as 0, so a fresh install or a skipped feature never reads as failure.
 * The week runs Monday to today. Sleep looks at the last 7 nights, like Recharge.
 */

type Live = { deletedAt: number | null };
export type WeekInput = {
  today: Day;
  /** Minutes since midnight now, so a 9 pm reminder is not "missed" at lunch. */
  nowMin: Min;
  water: readonly (Live & { day: Day; ml: number })[];
  goalOn: (day: Day) => number;
  meds: readonly (Live & { id: string; remindTimes: readonly Min[]; createdAt: Ms })[];
  doses: readonly (Live & { medId: string; at: Ms })[];
  sessions: readonly (Live & { date: Day; status: string })[];
  plan: readonly { type: string }[];
  body: readonly (Live & { day: Day; sleepMin: number | null; source: string })[];
};

export type WeekKey = 'water' | 'meds' | 'gym' | 'sleep';
export type WeekStat = { key: WeekKey; label: string; value: string; /** 0 to 1, for the bar. */ pct: number };

const clamp = (n: number): number => Math.max(0, Math.min(1, n));
const days = (from: Day, to: Day): Day[] => { const out: Day[] = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

/** Days at or over the goal. Counting starts on the first day a drink was logged this week, and today only counts once it is met. */
export function waterWeek(entries: readonly (Live & { day: Day; ml: number })[], goalOn: (day: Day) => number, today: Day): { onGoal: number; days: number } | null {
  const monday = startOfWeek(today);
  const mine = entries.filter((e) => e.deletedAt === null && e.day >= monday && e.day <= today);
  if (!mine.length) return null;
  const first = mine.reduce((a, e) => (e.day < a ? e.day : a), today);
  let onGoal = 0;
  let counted = 0;
  for (const d of days(first, today)) {
    const ml = mine.filter((e) => e.day === d).reduce((a, e) => a + e.ml, 0);
    const met = ml >= goalOn(d);
    if (d === today && !met) continue;
    counted += 1;
    if (met) onGoal += 1;
  }
  return counted ? { onGoal, days: counted } : null;
}

/** Doses taken against doses due: one per reminder time, from the medicine's first day, and today only up to the time now. */
export function medsWeek(meds: WeekInput['meds'], doses: WeekInput['doses'], today: Day, nowMin: Min): { taken: number; due: number } | null {
  const monday = startOfWeek(today);
  let taken = 0;
  let due = 0;
  for (const m of meds) {
    if (m.deletedAt !== null || m.remindTimes.length === 0) continue;
    const planned = m.remindTimes.length;
    const created = dayKey(m.createdAt);
    const from = created > monday ? created : monday;
    const mine = doses.filter((d) => d.deletedAt === null && d.medId === m.id);
    for (const d of days(from, today)) {
      const got = Math.min(planned, mine.filter((x) => dayKey(x.at) === d).length);
      const over = d === today ? m.remindTimes.filter((t) => t <= nowMin).length : planned;
      const owed = Math.max(over, got);
      due += owed;
      taken += got;
    }
  }
  return due > 0 ? { taken, due } : null;
}

/** Sessions finished this week against the training days in the plan. No plan, no stat. */
export function gymWeek(sessions: WeekInput['sessions'], plan: WeekInput['plan'], today: Day): { done: number; planned: number } | null {
  const planned = plan.filter((d) => d.type !== 'Rest').length;
  if (!planned) return null;
  const monday = startOfWeek(today);
  const trained = new Set(sessions.filter((s) => s.deletedAt === null && s.status === 'done' && s.date >= monday && s.date <= addDays(monday, 6)).map((s) => s.date));
  return { done: Math.min(trained.size, planned), planned };
}

/** Average of the nights logged by hand in the last 7 days. Health Connect rows and empty nights are not counted. */
export function avgSleep(body: WeekInput['body'], today: Day): { min: number; nights: number } | null {
  const from = addDays(today, -6);
  const mins = body.filter((b) => b.deletedAt === null && b.source === 'manual' && b.day >= from && b.day <= today && (b.sleepMin ?? 0) > 0).map((b) => b.sleepMin as number);
  return mins.length ? { min: Math.round(mins.reduce((a, b) => a + b, 0) / mins.length), nights: mins.length } : null;
}

const hm = (min: number): string => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;

/** One dry line from the bars. Sleep under 6 hours speaks first, because it drags the rest. */
export function weekLine(stats: readonly WeekStat[]): string {
  if (!stats.length) return '';
  const sleep = stats.find((s) => s.key === 'sleep');
  if (sleep && sleep.pct < 0.75) return 'Sleep is the weak link this week. Bed is free and right there.';
  const mean = stats.reduce((a, s) => a + s.pct, 0) / stats.length;
  if (stats.every((s) => s.pct >= 1)) return 'Everything on target. Suspiciously clean.';
  if (mean >= 0.8) return 'Annoyingly consistent. Keep it boring.';
  if (mean >= 0.5) return 'Decent. The week is not over, and neither are you.';
  if (mean >= 0.25) return 'A slow one. Drink some water and call it a reset.';
  return 'Rough week so far. Tomorrow has a clean slate and a glass of water.';
}

/** The card: only the stats that have data, and one line. Null when there is nothing to show. */
export function weekSummary(i: WeekInput): { stats: WeekStat[]; line: string } | null {
  const stats: WeekStat[] = [];
  const w = waterWeek(i.water, i.goalOn, i.today);
  if (w) stats.push({ key: 'water', label: 'water days on goal', value: `${w.onGoal} of ${w.days}`, pct: clamp(w.onGoal / w.days) });
  const m = medsWeek(i.meds, i.doses, i.today, i.nowMin);
  if (m) stats.push({ key: 'meds', label: 'doses taken', value: `${m.taken} of ${m.due}`, pct: clamp(m.taken / m.due) });
  const g = gymWeek(i.sessions, i.plan, i.today);
  if (g) stats.push({ key: 'gym', label: 'sessions done', value: `${g.done} of ${g.planned}`, pct: clamp(g.done / g.planned) });
  const s = avgSleep(i.body, i.today);
  if (s) stats.push({ key: 'sleep', label: 'average sleep', value: hm(s.min), pct: clamp(s.min / 480) });
  return stats.length ? { stats, line: weekLine(stats) } : null;
}
