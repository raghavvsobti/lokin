/**
 * Pure rules for manifestations: sessions, the flame, streaks, the "heard" rule and the ping text.
 * Nothing here reads a store or a clock. Callers pass the day.
 */
import type { MediaRef } from '@/lib/media';
import type { BaseRecord } from '@/lib/record';
import { addDays, type Day, type Min, type Ms } from '@/lib/time';
import type { ArtKey } from './art';

export type Mode = 'Read' | 'Listen' | 'Both';
export const MODES: readonly Mode[] = ['Read', 'Listen', 'Both'];

/** One reminder time. The id is stable: marks hang on it, so moving the time keeps today's progress. */
export type Slot = { id: string; minutes: Min };

export type Manifestation = BaseRecord & {
  /** Short name for lists, for example 'Run 10 km'. */
  title: string;
  /** True once the user typed the name, so editing the statement keeps it. */
  titleLocked: boolean;
  /** The full statement, starting with 'I am'. */
  text: string;
  mode: Mode;
  slots: Slot[];
  recordingId: string | null;
  goalId: string | null;
  since: Day;
  /** First day that counts for the flame. */
  countsFrom: Day;
  pausedAt: Ms | null;
  /** The day the user said it came true. */
  cameTrueAt: Day | null;
};

export type Recording = BaseRecord & {
  manifestationId: string | null;
  /** The stored file. Null for a sample, or while an old cache file is waiting to be moved. */
  media: MediaRef | null;
  /** An absolute file from before durable storage. Moved into `media` at launch. */
  legacyUri: string | null;
  /** True when the file was lost (cache cleared). */
  missing: boolean;
  secs: number;
  source: 'recorded' | 'imported' | 'sample';
  label: string;
};

export type SessionMark = BaseRecord & {
  manifestationId: string;
  slotId: string;
  day: Day;
  read: boolean;
  heard: boolean;
  done: boolean;
  doneAt: Ms | null;
};

export type CameTrue = BaseRecord & {
  manifestationId: string | null;
  title: string;
  note: string;
  /** The day it came true. */
  day: Day;
  /** The day it was first written. */
  startedOn: Day | null;
  goalId: string | null;
};

export const AREAS = ['Body', 'Travel', 'Home', 'Work', 'Love'] as const;
export type Area = (typeof AREAS)[number];

export type Picture = BaseRecord & {
  title: string;
  area: Area;
  media: MediaRef | null;
  legacyUri: string | null;
  missing: boolean;
  /** Sample drawing, demo only. */
  art: ArtKey | null;
  bg: string;
  width: number;
  height: number;
  manifestationIds: string[];
  sort: number;
};

export const MAX_SLOTS = 8;

const live = <T extends BaseRecord>(l: readonly T[]) => l.filter((r) => r.deletedAt === null);

/* ---------- text ---------- */

/**
 * 'calm' and 'I am calm' both become 'I am calm'. Line breaks collapse to spaces.
 * A whole script written as sentences ("Thank you, Shiv ji. ...") stays as written: putting
 * 'I am' in front would break its first sentence. That also repairs scripts saved earlier with it.
 */
export function statementOf(body: string): string {
  const text = body.replace(/\s+/g, ' ').trim().replace(/^I am\s+/i, '');
  if (isScript(text)) return text;
  return `I am ${text}`;
}

/** Several sentences that start with a capital letter: a script, not a phrase to finish 'I am'. */
function isScript(text: string): boolean {
  if (/^(I|I'm|I’m|My|Thank|Thanks)\b/.test(text)) return true;
  return /^[A-Z]/.test(text) && text.split(/\s+/).length > 3 && /[.!?]\s+\S/.test(text);
}

/** The part after 'I am'. */
export const bodyOf = (statement: string): string => statement.replace(/^I am\s+/i, '');

/** 'strong, calm.' becomes 'Strong, calm' as a list title. */
export function titleFrom(body: string): string {
  const s = body.replace(/\s+/g, ' ').trim().replace(/[.!]+$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Morning, Afternoon, Evening or Night for a reminder time. */
export function partOfDay(min: Min): 'Morning' | 'Afternoon' | 'Evening' | 'Night' {
  const h = Math.floor(min / 60);
  if (h >= 4 && h < 12) return 'Morning';
  if (h >= 12 && h < 17) return 'Afternoon';
  if (h >= 17 && h < 21) return 'Evening';
  return 'Night';
}

/** 72 becomes '1:12'. */
export function clockOf(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The next round hour after `at`, or 7:00 am once it is past 9 pm. */
export function defaultTime(at: Min): Min {
  if (at >= 21 * 60) return 7 * 60;
  return (Math.floor(at / 60) + 1) * 60;
}

/** The first round hour from 8 am on that no slot uses, nearest after `from`. */
export function suggestTime(used: readonly Min[], from: Min): Min {
  const taken = new Set(used);
  const start = Math.min(22, Math.floor(from / 60) + 1);
  for (let i = 0; i < 24; i++) {
    const m = ((start + i) % 24) * 60;
    if (!taken.has(m)) return m;
  }
  return start * 60;
}

/* ---------- sessions ---------- */

/** Manifestations that count on `day`: not deleted, not paused, not came true, started counting. */
export function activeOn(items: readonly Manifestation[], day: Day): Manifestation[] {
  return live(items).filter((m) => m.pausedAt === null && m.cameTrueAt === null && m.slots.length > 0 && m.countsFrom <= day);
}

export type Session = { m: Manifestation; slot: Slot; day: Day; key: string; index: number; count: number };

export const sessionKey = (day: Day, slotId: string): string => `${day}:${slotId}`;

/** Every session of a day, earliest first. */
export function sessionsOf(items: readonly Manifestation[], day: Day): Session[] {
  const out: Session[] = [];
  for (const m of activeOn(items, day)) {
    const slots = [...m.slots].sort((a, b) => a.minutes - b.minutes);
    slots.forEach((slot, index) => out.push({ m, slot, day, key: sessionKey(day, slot.id), index, count: slots.length }));
  }
  return out.sort((a, b) => a.slot.minutes - b.slot.minutes || a.m.createdAt - b.m.createdAt);
}

const NONE = { read: false, heard: false, done: false, doneAt: null as Ms | null };

/** Progress of one session. Missing means nothing done. */
export function markOf(marks: readonly SessionMark[], day: Day, slotId: string): { read: boolean; heard: boolean; done: boolean; doneAt: Ms | null } {
  const m = marks.find((x) => x.deletedAt === null && x.day === day && x.slotId === slotId);
  return m ?? NONE;
}

/** Read needs the switch, Listen needs the recording heard, Both needs both. */
export function modeMet(mode: Mode, mk: { read: boolean; heard: boolean }): boolean {
  if (mode === 'Read') return mk.read;
  if (mode === 'Listen') return mk.heard;
  return mk.read && mk.heard;
}

/** The day is lit only when every session of every active manifestation is done. */
export function dayComplete(items: readonly Manifestation[], marks: readonly SessionMark[], day: Day): boolean {
  const all = sessionsOf(items, day);
  return all.length > 0 && all.every((s) => markOf(marks, day, s.slot.id).done);
}

export function nextPending(items: readonly Manifestation[], marks: readonly SessionMark[], day: Day): Session | undefined {
  return sessionsOf(items, day).find((s) => !markOf(marks, day, s.slot.id).done);
}

/** Sessions still to do today. One counting rule for tiles, notifications and stats. */
export function pendingCount(items: readonly Manifestation[], marks: readonly SessionMark[], day: Day): number {
  return sessionsOf(items, day).filter((s) => !markOf(marks, day, s.slot.id).done).length;
}

export type SlotTile = { minutes: Min; done: boolean; sessions: Session[] };

/** One tile per distinct reminder time. A tile is done when all its sessions are. */
export function tilesOf(items: readonly Manifestation[], marks: readonly SessionMark[], day: Day): SlotTile[] {
  const by = new Map<Min, Session[]>();
  for (const s of sessionsOf(items, day)) by.set(s.slot.minutes, [...(by.get(s.slot.minutes) ?? []), s]);
  return [...by.entries()].map(([minutes, sessions]) => ({ minutes, sessions, done: sessions.every((s) => markOf(marks, day, s.slot.id).done) }));
}

/** The first day that counts: today when every slot is still ahead (or the user asks), else tomorrow. */
export function countsFromFor(slots: readonly Slot[], nowMin: Min, today: Day, countToday: boolean): Day {
  const passed = slots.some((s) => s.minutes <= nowMin);
  return passed && !countToday ? addDays(today, 1) : today;
}

/** True when saving now would start a manifestation with a slot already past. */
export const hasPassedSlot = (slots: readonly Slot[], nowMin: Min): boolean => slots.some((s) => s.minutes <= nowMin);

/* ---------- streaks ---------- */

/** Consecutive lit days. Today counts when lit, else the run may end yesterday. */
export function streakOf(lit: readonly Day[], today: Day): number {
  const set = new Set(lit);
  let n = 0;
  for (let d = set.has(today) ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) n += 1;
  return n;
}

/** The longest run of lit days ever. */
export function bestOf(lit: readonly Day[]): number {
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of [...new Set(lit)].sort()) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Add a day, keeping the list sorted and unique. Past days are never removed here. */
export function withDay(lit: readonly Day[], day: Day): Day[] {
  return lit.includes(day) ? [...lit] : [...lit, day].sort();
}

/** Keep the lit list small: past 800 days, drop the oldest runs that are not part of the current streak. */
export function compactLit(lit: readonly Day[], today: Day): Day[] {
  if (lit.length <= 800) return [...lit];
  const keepFrom = addDays(today, -799);
  return lit.filter((d) => d >= keepFrom);
}

/* ---------- listening ---------- */

export type Heard = { credited: number; last: number | null; lastAt: number | null };
export const newHeard = (): Heard => ({ credited: 0, last: null, lastAt: null });

/**
 * Credit played time. A jump larger than the real time elapsed (a seek, a reload) is not credited,
 * and neither is going back. `t` is the player position in seconds, `atMs` a monotonic clock.
 */
export function creditHeard(h: Heard, t: number, atMs: number, playing: boolean): Heard {
  if (!playing || h.last === null || h.lastAt === null) return { ...h, last: t, lastAt: atMs };
  const dt = t - h.last;
  const real = (atMs - h.lastAt) / 1000;
  const credit = dt > 0 && dt <= real + 1.5 ? dt : 0;
  return { credited: h.credited + credit, last: t, lastAt: atMs };
}

/** Heard once at least 90 percent of the recording was played in real time. */
export const isHeard = (h: Heard, duration: number): boolean => duration > 0 && h.credited >= duration * 0.9;

/* ---------- ping text ---------- */

/** The tail line of the card. It holds only for the moment it is drawn, so it is never in the OS text. */
export function pingTail(left: number): string {
  if (left <= 0) return 'Flame is lit. Say it again if you like.';
  if (left === 1) return 'Finish this one and your flame lights up.';
  return `${left - 1} more after this one today.`;
}

/**
 * The text of a manifest ping. The OS copy uses static facts only (title and statement). The card
 * adds the tail, which is true only while it is on screen.
 */
export function manifestPingText(sessions: readonly { text: string }[], left: number): { title: string; body: string; tail: string } {
  const n = sessions.length;
  return {
    title: n > 1 ? `Manifest time. ${n} sessions` : 'Manifest time',
    body: n === 1 ? sessions[0].text : sessions.map((s) => s.text).join(' '),
    tail: pingTail(left),
  };
}

/** '3 times a day. Text and recording' */
export function describe(m: Manifestation, time: (min: Min) => string): string {
  const n = m.slots.length;
  const sorted = [...m.slots].sort((a, b) => a.minutes - b.minutes);
  const often = n === 0 ? 'No reminders' : n === 1 ? `${time(sorted[0].minutes)} only` : n === 2 ? 'Twice a day' : `${n} times a day`;
  const what = m.mode === 'Read' ? 'Text' : m.mode === 'Listen' ? 'Recording' : 'Text and recording';
  return `${often}. ${what}`;
}

/** Whole days between two day keys, for "Manifested for N days". */
export function manifestedDays(startedOn: Day | null, day: Day): number {
  if (!startedOn) return 0;
  const [ya, ma, da] = startedOn.split('-').map(Number);
  const [yb, mb, db] = day.split('-').map(Number);
  return Math.max(0, Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000));
}

/** "Manifested for 7 months" style line from a day count. */
export function manifestedLine(days: number): string {
  if (days < 1) return 'Manifested for less than a day';
  if (days < 60) return `Manifested for ${days} ${days === 1 ? 'day' : 'days'}`;
  if (days < 365) return `Manifested for ${Math.round(days / 30)} months`;
  const y = Math.round((days / 365) * 10) / 10;
  return y === 1 ? 'Manifested for 1 year' : `Manifested for ${y} years`;
}

/** Tile heights follow the stored ratio: 150 for square, up to 260 for tall. Stable when others are added. */
export function tileHeight(width: number, height: number, colWidth = 165): number {
  const ratio = width > 0 && height > 0 ? height / width : 1;
  return Math.round(Math.min(260, Math.max(110, colWidth * ratio)));
}

/** "N pictures", "1 picture", "No pictures", or "3 of 12 pictures" when filtered. */
export function picturesLine(shown: number, total: number): string {
  const noun = (n: number) => (n === 1 ? '1 picture' : `${n} pictures`);
  if (total === 0) return 'No pictures';
  return shown === total ? noun(total) : `${shown} of ${noun(total)}`;
}
