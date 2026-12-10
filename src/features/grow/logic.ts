/** Pure rules for skills and topics (GROW spec, Grow screen). No store, no clock: callers pass the day. */
import type { BaseRecord } from '@/lib/record';
import { addDays, type Day, type DayRange, type Ms } from '@/lib/time';

/** `priorMinutes`: practice from before logging existed (the first APK kept only a total). */
/** A practice nudge: time of day and the weekdays it rings (Monday first). */
export type SkillNudge = { min: number; days: boolean[] };
export type Skill = BaseRecord & { name: string; targetHours: number; priorMinutes: number; perWeek?: number; nudge?: SkillNudge | null };
export type PracticeLog = BaseRecord & { skillId: string; day: Day; minutes: number; note: string };
export type Topic = BaseRecord & {
  title: string;
  mins: number;
  link: string | null;
  note: string;
  learnedOn: Day | null;
  learnedAt: Ms | null;
  sort: number;
};

export const MAX_SKILL_TARGET = 10_000;
export const MAX_NAME = 60;
export const MAX_TOPIC = 160;

const live = <T extends BaseRecord>(l: readonly T[]) => l.filter((r) => r.deletedAt === null);

/** Hours practised, from live logs, in an optional day range. */
export function hoursOf(logs: readonly PracticeLog[], skillId: string, range?: DayRange): number {
  const mins = live(logs)
    .filter((l) => l.skillId === skillId && (!range || (l.day >= range.from && l.day <= range.to)))
    .reduce((n, l) => n + l.minutes, 0);
  return mins / 60;
}

/** All hours for a skill: prior minutes plus every live log. */
export function totalHours(skill: Pick<Skill, 'id' | 'priorMinutes'>, logs: readonly PracticeLog[]): number {
  return (skill.priorMinutes ?? 0) / 60 + hoursOf(logs, skill.id);
}

/** Hours as shown: one decimal under 10, whole above. */
export function hoursLabel(hours: number): string {
  if (hours >= 10) return String(Math.round(hours));
  const r = Math.round(hours * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export type Progress = { pct: number; done: boolean; label: string };

/** Progress toward a target. A target under 1 never divides: it gives 0 percent. */
export function progressOf(hours: number, target: number): Progress {
  const safe = Number.isFinite(hours) && hours > 0 ? hours : 0;
  const t = Number.isFinite(target) && target >= 1 ? target : 0;
  const pct = t === 0 ? 0 : Math.min(100, (safe / t) * 100);
  const done = t > 0 && safe >= t;
  return { pct, done, label: done ? 'Done' : `${hoursLabel(safe)} of ${hoursLabel(t)} hours` };
}

/** Whether a name and target can be saved. Returns the message to show, or null. */
export function skillError(name: string, target: number): string | null {
  if (!name.trim()) return 'Give the skill a name.';
  if (!Number.isFinite(target) || target < 1) return 'The goal must be at least 1 hour.';
  if (target > MAX_SKILL_TARGET) return 'That goal is too big. Keep it under 10,000 hours.';
  return null;
}

/** Consecutive days with a log. Today counts when logged, else the run may end yesterday. */
export function skillStreak(logs: readonly PracticeLog[], skillId: string, today: Day): { streak: number; best: number } {
  const days = new Set(live(logs).filter((l) => l.skillId === skillId && l.minutes > 0).map((l) => l.day));
  let streak = 0;
  for (let d: Day = days.has(today) ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) streak += 1;
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of [...days].sort()) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { streak, best };
}

/** The pick for today: the topic learned today, else the first not yet learned. */
export function todaysPick(topics: readonly Topic[], today: Day): Topic | undefined {
  const list = live(topics).sort((a, b) => a.sort - b.sort);
  return list.find((t) => t.learnedOn === today) ?? list.find((t) => t.learnedOn === null);
}

/** Which empty or finished state the learn card is in. */
export function learnState(topics: readonly Topic[], today: Day): 'empty' | 'cleared' | 'pick' | 'done' {
  const list = live(topics);
  if (list.length === 0) return 'empty';
  if (list.some((t) => t.learnedOn === today)) return 'done';
  return list.some((t) => t.learnedOn === null) ? 'pick' : 'cleared';
}

/** Topics learned in a range. */
export function learnedIn(topics: readonly Topic[], range: DayRange): number {
  return live(topics).filter((t) => t.learnedOn !== null && t.learnedOn >= range.from && t.learnedOn <= range.to).length;
}

/** The Brain row for skills. */
export function skillsLine(n: number): string {
  return n === 0 ? 'No skills' : n === 1 ? '1 skill' : `${n} skills`;
}

/** The skill with the highest progress, for the tint. */
export function topSkillId(skills: readonly Skill[], logs: readonly PracticeLog[]): string | null {
  let best: { id: string; p: number } | null = null;
  for (const s of live(skills)) {
    const p = progressOf(totalHours(s, logs), s.targetHours).pct;
    if (!best || p > best.p) best = { id: s.id, p };
  }
  return best && best.p > 0 ? best.id : null;
}
