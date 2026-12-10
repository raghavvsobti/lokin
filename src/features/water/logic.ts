import { litres } from '@/lib/format';
import { addDays, atMin, dayKey, eachDay, type Day, type Min, type Ms } from '@/lib/time';

import { BOTTLE_SIZES, DEFAULT_GOAL, GLASS_SIZES, sizeOf, type WaterData, type WaterEntry, type WaterMode } from './store';

const liveOn = (entries: readonly WaterEntry[], day: Day) => entries.filter((e) => e.deletedAt === null && e.day === day);

/** Millilitres drunk on a day. */
export const waterOn = (entries: readonly WaterEntry[], day: Day): number => liveOn(entries, day).reduce((n, e) => n + e.ml, 0);

/** The goal in force on a day: the last history item that starts on or before it. Null when none was ever set. */
export function goalOn(history: readonly { from: Day; goalMl: number }[], day: Day): number | null {
  const hit = [...history].filter((g) => g.from <= day).sort((a, b) => a.from.localeCompare(b.from)).pop();
  return hit ? hit.goalMl : null;
}

/** The goal to show: the one in force, else the proposed 2.5 L. */
export const goalOr = (history: readonly { from: Day; goalMl: number }[], day: Day): number => goalOn(history, day) ?? DEFAULT_GOAL;

/** Average ml per day over the last `days` complete days (today left out). Null with no entries in range. */
export function avgMl(entries: readonly WaterEntry[], today: Day, days: number): number | null {
  const range = eachDay({ from: addDays(today, -days), to: addDays(today, -1) });
  const totals = range.map((d) => waterOn(entries, d)).filter((n) => n > 0);
  return totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null;
}

export type SizeCheck = { ok: true; ml: number } | { ok: false; error: string };

/** SCOPE ranges: bottle 500 to 2,000 ml, glass 150 to 400 ml. */
export function validateSize(mode: WaterMode, ml: number): SizeCheck {
  const [lo, hi, msg] = mode === 'Bottle' ? [500, 2000, 'Pick 0.5 to 2 L.'] : [150, 400, 'Pick 150 to 400 ml.'];
  return Number.isFinite(ml) && ml >= lo && ml <= hi ? { ok: true, ml: Math.round(ml) } : { ok: false, error: msg };
}

/** A goal step of 250 ml inside 0.5 to 5 L. */
export const stepGoal = (goal: number, dir: 1 | -1): number => Math.max(500, Math.min(5000, goal + dir * 250));

/** `1.25 bottles to go`, or `Hydrated. Iconic.` at or past the goal. */
export function leftText(goal: number, total: number, size: number, mode: WaterMode): string {
  const rest = goal - total;
  if (rest <= 0) return 'Hydrated. Iconic.';
  const k = Math.ceil((rest / size) * 4) / 4;
  const unit = mode === 'Bottle' ? 'bottle' : 'glass';
  const many = mode === 'Bottle' ? 'bottles' : 'glasses';
  return `${k} ${k === 1 ? unit : many} to go`;
}

/** Bottle fill from 0 to 1. Past the goal the bottle stays full. */
export const fill = (goal: number, total: number): number => (goal > 0 ? Math.max(0, Math.min(1, total / goal)) : 0);

/** The one quick add everyone shares (D40): a quarter bottle rounded to whole ml, or one glass. */
export function waterStep(p: Pick<WaterData, 'mode' | 'bottle' | 'glass'>): { ml: number; label: string } {
  return p.mode === 'Bottle' ? { ml: Math.round(p.bottle / 4), label: '¼ bottle' } : { ml: p.glass, label: '1 glass' };
}

/** `Added 250 ml` */
export const addedText = (ml: number): string => `Added ${ml} ml`;

/** The add buttons on the Water screen, as `[label, fraction]`. */
export const addButtons = (mode: WaterMode): [string, number][] =>
  mode === 'Bottle' ? [['¼ bottle', 0.25], ['½ bottle', 0.5], ['Full bottle', 1]] : [['Half glass', 0.5], ['1 glass', 1], ['2 glasses', 2]];

/** `Every 90 min, 9 am to 8 pm` */
export function reminderLine(r: { start: Min; end: Min; gapMin: number }, fmt: (m: Min) => string): string {
  const side = (m: Min) => fmt(m).replace(':00 ', ' ');
  return `Every ${r.gapMin} min, ${side(r.start)} to ${side(r.end)}`;
}

/** The goal met stops today's reminders. `skip` days hold no ping. */
export type WaterPlan = { at: Ms; day: Day; body: string }[];

/** Slots from `start` every `gap` minutes up to `end`, for today and tomorrow, after `at`. Nothing once today's goal is met. */
export function planWater(d: Pick<WaterData, 'remind' | 'entries' | 'goalHistory'>, at: Ms): WaterPlan {
  if (!d.remind.on || d.remind.gapMin < 30) return [];
  const today = dayKey(at);
  const total = waterOn(d.entries, today);
  const goal = goalOr(d.goalHistory, today);
  const out: WaterPlan = [];
  for (const day of [today, addDays(today, 1)]) {
    if (day === today && total >= goal) continue;
    for (let m = d.remind.start; m <= d.remind.end; m += d.remind.gapMin) {
      const when = atMin(day, m);
      if (when > at) out.push({ at: when, day, body: `${litres(day === today ? total : 0)} so far. A glass now?` });
    }
  }
  return out;
}

export { BOTTLE_SIZES, GLASS_SIZES, sizeOf };
