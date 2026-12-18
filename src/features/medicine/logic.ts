/**
 * Pure medicine logic. HS-1: nothing here calculates, converts, rounds or defaults a dose.
 * The only arithmetic on the user's numbers is the label gap end time (open question Q-H1).
 */
import { formatDay, formatTime, plural } from '@/lib/format';
import { addDays, atMin, dayKey, diffDays, minOf, type Day, type Ms } from '@/lib/time';

import type { DoseLog, Med, MedSymptom } from './store';

/** The shape of a sickness the Sick screen passes in. The Glow store owns the record. */
type Symptom = 'Fever' | 'Acidity' | 'Other';
type Illness = { symptom: Symptom; startedAt: Ms; endedAt: Ms | null; worse: boolean };

const HOUR_MS = 3_600_000;
export const DAY24_MS = 24 * HOUR_MS;

export const live = <T extends { deletedAt: number | null }>(list: readonly T[]): T[] => list.filter((r) => r.deletedAt === null);

/* ---------- expiry and sections ---------- */

/** Days until expiry (negative once expired), or null when there is no date. */
export const daysLeft = (m: Pick<Med, 'expiry'>, today: Day): number | null => (m.expiry ? diffDays(today, m.expiry) : null);

export const isExpired = (m: Pick<Med, 'expiry'>, today: Day): boolean => (daysLeft(m, today) ?? 1) < 0;

/** A prescribed medicine whose course finished before today. */
export const courseEnded = (m: Pick<Med, 'prescribed' | 'course'>, today: Day): boolean => m.prescribed && !!m.course && m.course.endsOn < today;

/** True inside a prescription's course (no course saved means no course to be inside). */
export const inCourse = (m: Pick<Med, 'prescribed' | 'course'>, today: Day): boolean =>
  !!m.course && m.course.startsOn <= today && today <= m.course.endsOn;

export type Section = 'replace' | 'low' | 'fine';

/** A medicine appears once, in the first section it qualifies for (GLOW Medicine R2). */
export function sectionOf(m: Med, today: Day): Section {
  const d = daysLeft(m, today);
  if ((d !== null && d <= 30) || courseEnded(m, today)) return 'replace';
  if (m.stock !== null && m.stock <= m.lowMark) return 'low';
  return 'fine';
}

/** `Expired`, `Today`, `12 days`, `4 left`, `Aug 2027` or `No date`. */
export function trailOf(m: Med, today: Day): string {
  const sec = sectionOf(m, today);
  const d = daysLeft(m, today);
  if (sec === 'replace') {
    if (d !== null && d < 0) return 'Expired';
    if (d === 0) return 'Today';
    if (d !== null && d <= 30) return plural(d, 'day');
    return 'Course ended';
  }
  if (sec === 'low') return `${m.stock} left`;
  return expiryText(m);
}

/** `Aug 2027` for a month expiry, a short date for a day expiry, `No date` when unknown. */
export function expiryText(m: Pick<Med, 'expiry' | 'expiryPrecision'>): string {
  if (!m.expiry) return 'No date';
  return m.expiryPrecision === 'month' ? formatDay(m.expiry, 'monthYear').replace(/^(\p{L}{3})\p{L}*/u, '$1') : formatDay(m.expiry, 'short');
}

/** `Expires in 12 days`, `Expires today`, `Expired`, or '' without a date. */
export function expiresLine(m: Pick<Med, 'expiry'>, today: Day): string {
  const d = daysLeft(m, today);
  if (d === null) return '';
  if (d < 0) return 'Expired';
  return d === 0 ? 'Expires today' : `Expires in ${plural(d, 'day')}`;
}

/* ---------- doses ---------- */

/** Live doses of a medicine on one local day, oldest first. */
export const dosesOn = (doses: readonly DoseLog[], medId: string, day: Day): DoseLog[] =>
  live(doses).filter((d) => d.medId === medId && dayKey(d.at) === day).sort((a, b) => a.at - b.at);

export type Progress = { planned: number; taken: number; lastAt: Ms | null; done: boolean };

/** Doses planned (one per reminder time, at least one) against doses logged today. */
export function progressOf(m: Med, doses: readonly DoseLog[], today: Day): Progress {
  const mine = dosesOn(doses, m.id, today);
  const planned = Math.max(1, m.remindTimes.length);
  return { planned, taken: mine.length, lastAt: mine.length ? mine[mine.length - 1].at : null, done: mine.length >= planned };
}

/** The medicines the Glow tab lists: a reminder time, or a dose in the last 7 days. */
export function onGlowList(m: Med, doses: readonly DoseLog[], at: Ms): boolean {
  if (m.deletedAt !== null) return false;
  // A finished prescription no longer asks to be taken; it still shows while doses are recent.
  if (m.remindTimes.length > 0 && !courseEnded(m, dayKey(at))) return true;
  return live(doses).some((d) => d.medId === m.id && at - d.at <= 7 * DAY24_MS);
}

/** `Taken 9:02 am` */
export const takenText = (at: Ms): string => `Taken ${formatTime(minOf(at))}`;

/* ---------- allergy ---------- */

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The first allergy that appears as whole words in the name or an ingredient (GLOW MedAdd R6). */
export function allergyHit(allergies: readonly string[], m: Pick<Med, 'name' | 'ingredients'>): string | null {
  const haystacks = [m.name, ...m.ingredients].map((s) => s.toLowerCase());
  for (const a of allergies) {
    const word = a.trim().toLowerCase();
    if (!word) continue;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escape(word)}($|[^\\p{L}\\p{N}])`, 'u');
    if (haystacks.some((h) => re.test(h))) return a.trim();
  }
  return null;
}

/* ---------- validation (MedAdd R3) ---------- */

/** A positive whole number copied from the label. Blank is fine (no number). */
export function parseLabelNumber(s: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const t = s.trim();
  if (!t) return { ok: true, value: null };
  if (!/^\d+$/.test(t) || Number(t) < 1) return { ok: false, error: 'Copy the number from the label.' };
  return { ok: true, value: Number(t) };
}

export function courseError(c: { startsOn: Day; endsOn: Day } | null): string | null {
  return c && c.endsOn < c.startsOn ? 'The course ends before it starts.' : null;
}

/* ---------- Sick: matches and filters (HS-2, HS-3) ---------- */

export type Hidden = { med: Med; reason: string };
export type SickMatches = { shown: Med[]; hidden: Hidden[] };

/**
 * Cabinet medicines the user tagged with this symptom, minus those the safety rules hide.
 * `Other` never matches (HS-7). Order of the filters is the order of the spec.
 */
export function sickMatches(symptom: Symptom, meds: readonly Med[], doses: readonly DoseLog[], allergies: readonly string[], at: Ms): SickMatches {
  const out: SickMatches = { shown: [], hidden: [] };
  if (symptom === 'Other') return out;
  const today = dayKey(at);
  // A dose stamped in the future (clock moved back) still counts: the safe side is to hide more.
  const recent = live(doses).filter((d) => at - d.at < DAY24_MS);
  for (const m of live(meds)) {
    if (!m.symptoms.includes(symptom as MedSymptom)) continue;
    const hide = (reason: string) => out.hidden.push({ med: m, reason });
    if (!m.dose.trim()) hide('No dose saved from your label.');
    else if (isExpired(m, today)) hide('Expired.');
    else if (m.stock !== null && m.stock <= 0) hide('None left.');
    else if (m.prescribed && !inCourse(m, today)) hide('Prescription outside your course dates.');
    else if (allergyHit(allergies, m)) hide('Matches an allergy on your card.');
    else if (sharesIngredient(m, recent, meds)) hide('Shares an ingredient with a dose from the last 24 hours.');
    else if (m.maxDoses !== null && recent.filter((d) => d.medId === m.id).length >= m.maxDoses) hide('At your daily maximum.');
    else out.shown.push(m);
  }
  return out;
}

/** What a medicine is made of for the clash check: its label ingredients, or its name when none were copied. */
const madeOf = (m: Pick<Med, 'name' | 'ingredients'>): string[] =>
  (m.ingredients.length ? m.ingredients : [m.name]).map((i) => i.trim().toLowerCase()).filter(Boolean);

function sharesIngredient(m: Med, recent: readonly DoseLog[], meds: readonly Med[]): boolean {
  const mine = new Set(madeOf(m));
  return recent.some((d) => {
    if (d.medId === m.id) return false;
    // Tombstoned medicines count too: the dose was still taken. A dose of an unknown medicine matches by its saved name.
    const other = meds.find((x) => x.id === d.medId) ?? { name: d.medName, ingredients: [] };
    return madeOf(other).some((i) => mine.has(i));
  });
}

/* ---------- Sick: see a doctor, day count, label gap ---------- */

/** HS-6: a fever of 72 hours or more, or "Getting worse". Uses timestamps, so DST cannot move it. */
export function seeDoctor(ill: Pick<Illness, 'symptom' | 'startedAt' | 'endedAt' | 'worse'>, at: Ms): boolean {
  if (ill.endedAt !== null) return false;
  if (ill.worse) return true;
  return ill.symptom === 'Fever' && at - ill.startedAt >= 72 * HOUR_MS;
}

/** The sentence under "See a doctor". */
export function seeDoctorText(ill: Pick<Illness, 'symptom' | 'startedAt' | 'worse'>, at: Ms): string {
  if (ill.worse) return 'You said it is getting worse. See a doctor.';
  const days = Math.floor((at - ill.startedAt) / DAY24_MS);
  return `Your fever has lasted ${plural(days, 'day')}.`;
}

/** Local calendar days since the start, the start day being day 1 (GLOW Sick R1). */
export function dayCount(startedAt: Ms, at: Ms, endedAt: Ms | null = null): number {
  return diffDays(dayKey(startedAt), dayKey(endedAt ?? at)) + 1;
}

/** The user's own label gap added to the last dose. Never says the word safe (Q-H1). */
export function labelGapEnds(lastDoseAt: Ms | null, gapHours: number | null): { at: Ms; line: string } | null {
  if (lastDoseAt === null || gapHours === null || gapHours <= 0) return null;
  const at = lastDoseAt + gapHours * HOUR_MS;
  return { at, line: `Your label gap ends at ${formatTime(minOf(at))}` };
}

/* ---------- Emergency: current medicine (GLOW Emergency R4) ---------- */

/** Live, in date, and with a reminder, a dose in the last 14 days, or a course that includes today. */
export function currentMeds(meds: readonly Med[], doses: readonly DoseLog[], at: Ms): Med[] {
  const today = dayKey(at);
  return live(meds).filter((m) => {
    if (isExpired(m, today)) return false;
    if (m.remindTimes.length > 0) return true;
    if (live(doses).some((d) => d.medId === m.id && at - d.at <= 14 * DAY24_MS && at - d.at >= 0)) return true;
    return m.prescribed && inCourse(m, today);
  });
}

/**
 * Medicines taken on a schedule today: a reminder time, or a prescribed course running now.
 * Most of the Med kit is stored medicine for when it is needed, so it is left out.
 */
export function scheduledMeds(meds: readonly Med[], today: Day): Med[] {
  return live(meds).filter((m) => !isExpired(m, today) && (m.remindTimes.length > 0 || (m.prescribed && inCourse(m, today))));
}

/** `Name. 1 tablet`, or just the name with no dose. */
export const currentLine = (m: Pick<Med, 'name' | 'dose'>): string => (m.dose.trim() ? `${m.name}. ${m.dose.trim()}` : m.name);

/* ---------- missed doses (stats) ---------- */

/** Planned reminder doses with nothing logged, per medicine, over whole past days. */
export function missedDoses(meds: readonly Med[], doses: readonly DoseLog[], from: Day, to: Day, today: Day): { medId: string; name: string; n: number }[] {
  const out: { medId: string; name: string; n: number }[] = [];
  for (const m of live(meds)) {
    if (m.remindTimes.length === 0) continue;
    let n = 0;
    for (let d = from; d <= to && d < today; d = addDays(d, 1)) {
      if (m.createdAt > atMin(d, 24 * 60 - 1)) continue;
      if (m.prescribed && m.course && (d < m.course.startsOn || d > m.course.endsOn)) continue;
      n += Math.max(0, m.remindTimes.length - dosesOn(doses, m.id, d).length);
    }
    if (n > 0) out.push({ medId: m.id, name: m.name, n });
  }
  return out;
}


/** A purpose to sit after "For": lowercased, except names that carry a capital inside (Vitamin D, ORS). */
export function purposeAfterFor(t: string): string {
  return /[A-Z]/.test(t.slice(1)) ? t : t.toLowerCase();
}
