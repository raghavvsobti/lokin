import { formatTime, plural } from '@/lib/format';
import { addDays, minOf, startOfWeek, weekday, type Day, type Ms } from '@/lib/time';

import { byId } from './library';
import { planDay, type DayType, type GymSession, type PlanDay, type SetLog, type Units } from './store';

/* ---------- weight ---------- */

const LB = 2.20462;
/** `45 kg`, `99 lb` (lb rounded to 0.5). */
export function weight(kg: number, u: Units): string {
  const v = u === 'kg' ? Math.round(kg * 100) / 100 : Math.round(kg * LB * 2) / 2;
  return `${v} ${u}`;
}
/** Stored kg keeps 0.001 so 45 lb round trips. */
export const toKg = (v: number, u: Units): number => (u === 'kg' ? Math.round(v * 1000) / 1000 : Math.round((v / LB) * 1000) / 1000);
export const fromKg = (kg: number, u: Units): number => (u === 'kg' ? kg : Math.round(kg * LB * 2) / 2);

/* ---------- field checks (Exercise R4, GymPlanEdit R4) ---------- */

/** `3x12`, `3 x 12`, `3 × 12`. A bare `12` is not enough. */
export function parseSetsReps(s: string): { sets: number; reps: number } | null {
  const m = /^\s*(\d+)\s*[x×*]\s*(\d+)\s*$/i.exec(s);
  return m ? { sets: Number(m[1]), reps: Number(m[2]) } : null;
}

export type FieldCheck = { ok: true } | { ok: false; error: string };
export const checkSets = (n: number): FieldCheck => (Number.isInteger(n) && n >= 1 && n <= 10 ? { ok: true } : { ok: false, error: 'Sets: pick 1 to 10.' });
export const checkReps = (n: number): FieldCheck => (Number.isInteger(n) && n >= 1 && n <= 100 ? { ok: true } : { ok: false, error: 'Reps: pick 1 to 100.' });
export const checkWeightKg = (n: number): FieldCheck => (Number.isFinite(n) && n >= 0 && n <= 500 ? { ok: true } : { ok: false, error: 'Weight: pick 0 to 500 kg.' });
export const checkRest = (n: number): FieldCheck => (Number.isInteger(n) && n >= 10 && n <= 600 ? { ok: true } : { ok: false, error: 'Pick 10 to 600 seconds.' });

/** A `day` param: 0 to 6, else today. */
export function parseDayParam(p: string | undefined, today: Day): number {
  if (p === undefined || !/^\d+$/.test(p)) return weekday(today);
  const n = Number(p);
  return n >= 0 && n <= 6 ? n : weekday(today);
}

/* ---------- sessions and stats ---------- */

const done = (list: readonly GymSession[]) => list.filter((s) => s.deletedAt === null && s.status === 'done');

/** Distinct days with a finished session in a range. Two sessions on one day count once. */
export function daysTrained(sessions: readonly GymSession[], from: Day, to: Day): number {
  return new Set(done(sessions).filter((s) => s.date >= from && s.date <= to).map((s) => s.date)).size;
}

/** Training days planned in the week. */
export const plannedDays = (days: readonly PlanDay[]): number => days.filter((d) => d.type !== 'Rest').length;

/** This week against the plan. */
export function weekStats(sessions: readonly GymSession[], days: readonly PlanDay[], today: Day): { done: number; planned: number } {
  const monday = startOfWeek(today);
  return { done: daysTrained(sessions, monday, addDays(monday, 6)), planned: plannedDays(days) };
}

/**
 * Consecutive days ending today or yesterday. A finished session counts. A planned rest day, or a
 * Sick or Travel mode day, bridges the run without adding to it (Q-H4). A planned day still ahead
 * today does not break it. Needs a finished session in the run, else 0.
 */
export function gymStreak(sessions: readonly GymSession[], days: readonly PlanDay[], today: Day, covered: (d: Day) => boolean = () => false): number {
  const trained = new Set(done(sessions).map((s) => s.date));
  let run = 0;
  for (let i = 0; i < 400; i++) {
    const d = addDays(today, -i);
    if (trained.has(d)) run += 1;
    else if (i === 0) continue;
    else if (planDay(days, weekday(d)).type === 'Rest' || covered(d)) continue;
    else break;
  }
  return run;
}

/** Heaviest logged set of the last two finished sessions of each exercise: the biggest gain, in kg. */
export function gymBest(sessions: readonly GymSession[]): { exerciseId: string; gainKg: number } | null {
  const byEx = new Map<string, number[]>();
  for (const s of done(sessions).sort((a, b) => a.startedAt - b.startedAt)) {
    const best = new Map<string, number>();
    for (const l of s.sets) best.set(l.exerciseId, Math.max(best.get(l.exerciseId) ?? 0, l.weightKg));
    for (const [id, kg] of best) byEx.set(id, [...(byEx.get(id) ?? []), kg]);
  }
  let out: { exerciseId: string; gainKg: number } | null = null;
  for (const [id, list] of byEx) {
    if (list.length < 2) continue;
    const gain = list[list.length - 1] - list[list.length - 2];
    if (gain > 0 && (!out || gain > out.gainKg)) out = { exerciseId: id, gainKg: gain };
  }
  return out;
}

/** The median minutes of the last 5 finished sessions of a day type, rounded to 5. Null under 3 sessions. */
export function typicalMinutes(sessions: readonly GymSession[], type: DayType): number | null {
  const list = done(sessions).filter((s) => s.type === type && s.endedAt !== null).sort((a, b) => b.startedAt - a.startedAt).slice(0, 5)
    .map((s) => Math.max(1, Math.round(((s.endedAt as number) - s.startedAt) / 60_000))).sort((a, b) => a - b);
  if (list.length < 3) return null;
  const mid = list.length % 2 ? list[(list.length - 1) / 2] : (list[list.length / 2 - 1] + list[list.length / 2]) / 2;
  return Math.round(mid / 5) * 5;
}

/** The heaviest set of the most recent finished session with this exercise. */
export function lastTime(sessions: readonly GymSession[], exerciseId: string): { weightKg: number; reps: number } | null {
  for (const s of done(sessions).sort((a, b) => b.startedAt - a.startedAt)) {
    const sets = s.sets.filter((x) => x.exerciseId === exerciseId);
    if (sets.length) {
      const top = sets.reduce((a, b) => (b.weightKg > a.weightKg ? b : a));
      return { weightKg: top.weightKg, reps: top.reps };
    }
  }
  return null;
}

/** `Last time 42.5 kg for 12`, `Last time body weight for 12` or `First time`. */
export function lastTimeText(l: { weightKg: number; reps: number } | null, u: Units): string {
  if (!l) return 'First time';
  return `Last time ${l.weightKg ? weight(l.weightKg, u) : 'body weight'} for ${l.reps}`;
}

/** The numbers a tick stores: the last session's weight and reps when they exist, else the plan. */
export function plannedFor(sessions: readonly GymSession[], id: string, plan: { reps: number; weightKg: number }): { reps: number; weightKg: number } {
  const last = lastTime(sessions, id);
  return last ? { reps: plan.reps, weightKg: last.weightKg } : plan;
}

/** A session open for more than 12 hours asks to finish, ending at its last tick. */
export function staleSession(s: Pick<GymSession, 'status' | 'startedAt' | 'sets'>, at: Ms): { endAt: Ms } | null {
  if (s.status !== 'active' || at - s.startedAt < 12 * 3_600_000) return null;
  const last = s.sets.length ? Math.max(...s.sets.map((x: SetLog) => x.doneAt)) : s.startedAt;
  return { endAt: last };
}

/** Minutes of a finished session, at least 1. */
export const minutesOf = (s: Pick<GymSession, 'startedAt' | 'endedAt'>): number => Math.max(1, Math.round(((s.endedAt ?? s.startedAt) - s.startedAt) / 60_000));

/** `Workout saved. 52 min` */
export const savedText = (s: Pick<GymSession, 'startedAt' | 'endedAt'>): string => `Workout saved. ${minutesOf(s)} min`;

/** `1:30` */
export const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Spoken: `1 minute 30`. */
export function spokenTime(s: number): string {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${plural(m, 'minute')}${r ? ` ${r}` : ''}` : plural(r, 'second');
}

/** The ring of the rest timer: planned when a rest is running. */
export function planRest(s: GymSession | undefined, at: Ms): { at: Ms; body: string } | null {
  if (!s || s.status !== 'active' || s.restEndsAt === null || s.restEndsAt <= at) return null;
  return { at: s.restEndsAt, body: s.restNext || 'Next set' };
}

/** Day tile accessibility: `Monday, Push, done`. */
export const tileLabel = (name: string, type: DayType, isDone: boolean): string => `${name}, ${type}${isDone ? ', done' : ''}`;

/** The group's name of an exercise id, or the id when unknown. */
export const nameOf = (id: string): string => byId(id)?.name ?? id;

/** `Squat, lunges, calf raise and 3 more` */
export function exList(ids: readonly string[]): string {
  const names = ids.map(nameOf);
  const head = names.slice(0, 3).map((x, i) => (i ? x.toLowerCase() : x)).join(', ');
  return names.length > 3 ? `${head} and ${names.length - 3} more` : head;
}

/** Local time of a session start. */
export const startedText = (s: Pick<GymSession, 'startedAt'>): string => formatTime(minOf(s.startedAt));


/** Day names, Monday first. */
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

/** `Pull day`, `Rest day`, `Full body day`. */
export const dayTitle = (t: DayType): string => `${t} day`;

/** The short word on a week tile. */
export const tileWord = (t: DayType): string => (t === 'Full body' ? 'Full' : t);

/** `Push, pull, legs. 6 days a week`. */
export function splitText(days: readonly PlanDay[]): string {
  const types = [...new Set(days.filter((d) => d.type !== 'Rest').map((d) => d.type))];
  const n = plannedDays(days);
  const head = types.map((t, i) => (i ? t.toLowerCase() : t)).join(', ');
  return `${head}. ${n} ${n === 1 ? 'day' : 'days'} a week`;
}

/** `3 × 12 at 45 kg`, or `3 × 12` for body weight. */
export const setsText = (cfg: { sets: number; reps: number; weightKg: number }, u: Units): string =>
  `${cfg.sets} × ${cfg.reps}${cfg.weightKg ? ` at ${weight(cfg.weightKg, u)}` : ''}`;
