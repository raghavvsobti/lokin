import { plural } from '@/lib/format';
import { addDays, atMin, dayKey, diffDays, minOf, type Day, type Min, type Ms } from '@/lib/time';

export const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];
export const FOODS = ['Healthy', 'Okay', 'Junk'] as const;
export type Food = (typeof FOODS)[number];
/** About the night before the day it is logged on. */
export const DRINKS = ['None', 'A few', 'Party'] as const;
export type Drinks = (typeof DRINKS)[number];
export const GROOMS = ['Haircut', 'Beard trim'] as const;
export type Groom = (typeof GROOMS)[number];
export const GAPS = [120, 180, 240] as const;

export type MealLog = { what: string; food: Food | null; skipped: boolean; at: Ms };
export type DayLog = {
  day: Day;
  meals: Partial<Record<Meal, MealLog>>;
  /** Drinks the night before `day`. */
  drinks: Drinks | null;
  /** What got done today. An empty list means "neither". Null means not answered. */
  groom: Groom[] | null;
  /** The meds question was answered (the doses themselves live in the Med kit). Missing on older days. */
  meds?: boolean | null;
};

export type CheckinCfg = { on: boolean; start: Min; end: Min; gapMin: number };

export type Question = 'drinks' | Meal | 'meds' | 'groom';

/** The order on screen and in a ping, with the hour a question starts to make sense. */
export const QUESTIONS: readonly { id: Question; from: Min; ask: string; short: string }[] = [
  { id: 'drinks', from: 0, ask: 'Any drinks last night?', short: 'drinks last night' },
  { id: 'breakfast', from: 10 * 60, ask: 'What was breakfast?', short: 'breakfast' },
  { id: 'lunch', from: 15 * 60, ask: 'What was lunch?', short: 'lunch' },
  { id: 'meds', from: 12 * 60, ask: 'Took your meds?', short: 'meds' },
  { id: 'groom', from: 18 * 60, ask: 'Haircut or beard trim today?', short: 'haircut or trim' },
  { id: 'dinner', from: 19 * 60, ask: 'What was dinner?', short: 'dinner' },
];

export const MEAL_TITLE: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };

export const blankDay = (day: Day): DayLog => ({ day, meals: {}, drinks: null, groom: null });

export function dayOf(days: readonly DayLog[], day: Day): DayLog {
  return days.find((d) => d.day === day) ?? blankDay(day);
}

export function answered(d: DayLog, q: Question): boolean {
  if (q === 'drinks') return d.drinks !== null;
  if (q === 'groom') return d.groom !== null;
  if (q === 'meds') return d.meds === true;
  return !!d.meals[q];
}

/** The questions that apply: meds only for someone with medicines in their Med kit. */
export const questionsFor = (meds: boolean) => QUESTIONS.filter((q) => q.id !== 'meds' || meds);

/** Questions still open on a day, in screen order. `at` (minute of day) limits it to what makes sense by then. */
export function open(d: DayLog, cfg: Pick<CheckinCfg, 'end'>, atMinute: Min = 24 * 60, meds = false): Question[] {
  return questionsFor(meds).filter((q) => Math.min(q.from, cfg.end) <= atMinute && !answered(d, q.id)).map((q) => q.id);
}

export function openLine(qs: readonly Question[]): string {
  const names = qs.map((q) => QUESTIONS.find((x) => x.id === q)!.short);
  if (!names.length) return 'All answered';
  if (names.length === 1) return `Still open: ${names[0]}.`;
  return `Still open: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
}

/** Ring times between start and end, every gap. */
export function slots(cfg: CheckinCfg): Min[] {
  if (cfg.gapMin < 60 || cfg.end < cfg.start) return [];
  const out: Min[] = [];
  for (let m = cfg.start; m <= cfg.end; m += cfg.gapMin) out.push(m);
  return out;
}

export type CheckinPing = { at: Ms; day: Day; min: Min; body: string };

/**
 * Pings for the rest of today and all of tomorrow. Each slot asks only what is still open
 * and makes sense by then, so answering a question drops it from every later ping.
 */
export function planCheckin(cfg: CheckinCfg, days: readonly DayLog[], at: Ms, meds = false, fasting: (day: Day) => boolean = () => false): CheckinPing[] {
  if (!cfg.on) return [];
  const today = dayKey(at);
  const out: CheckinPing[] = [];
  for (const day of [today, addDays(today, 1)]) {
    const d = dayOf(days, day);
    for (const m of slots(cfg)) {
      const when = atMin(day, m);
      if (when <= at) continue;
      // On a fast nobody asks about breakfast and lunch. Dinner may break it.
      const qs = open(d, cfg, m, meds).filter((q) => !(fasting(day) && (q === 'breakfast' || q === 'lunch')));
      if (qs.length) out.push({ at: when, day, min: m, body: openLine(qs) });
    }
  }
  return out;
}

/** The latest night with a drink of the given kind. `before` covers nights from before the app. */
export function lastNight(days: readonly DayLog[], kinds: readonly Drinks[], before: Day | null = null): Day | null {
  let best = before;
  for (const d of days) {
    if (d.drinks && kinds.includes(d.drinks)) {
      const night = addDays(d.day, -1);
      if (!best || night > best) best = night;
    }
  }
  return best;
}

export function sinceLine(day: Day | null, today: Day, what: string): string {
  if (!day) return `No ${what} logged yet`;
  const n = diffDays(day, today);
  if (n <= 0) return `Last ${what} today`;
  if (n === 1) return `Last ${what} last night`;
  return `Last ${what} ${plural(n, 'day')} ago`;
}

export type Week = { healthy: number; okay: number; junk: number; skipped: number; drinkNights: number };

/** The seven days ending today. */
export function week(days: readonly DayLog[], today: Day): Week {
  const w: Week = { healthy: 0, okay: 0, junk: 0, skipped: 0, drinkNights: 0 };
  const from = addDays(today, -6);
  for (const d of days) {
    if (d.day < from || d.day > today) continue;
    for (const m of MEALS) {
      const l = d.meals[m];
      if (!l) continue;
      if (l.skipped) w.skipped++;
      else if (l.food === 'Healthy') w.healthy++;
      else if (l.food === 'Okay') w.okay++;
      else if (l.food === 'Junk') w.junk++;
    }
    if (d.drinks === 'A few' || d.drinks === 'Party') w.drinkNights++;
  }
  return w;
}

/** One day of the strip: breakfast, lunch and dinner, each a food tag, 'Skipped' or null (not answered). */
export type StripDay = { day: Day; meals: (Food | 'Skipped' | null)[] };

/** The seven days ending today, oldest first, for the "This week" strip. */
export function weekStrip(days: readonly DayLog[], today: Day): StripDay[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    const d = dayOf(days, day);
    return { day, meals: MEALS.map((m) => { const l = d.meals[m]; return !l ? null : l.skipped ? 'Skipped' : l.food; }) };
  });
}

/** Spoken form of a strip day, for screen readers. */
export function stripLabel(s: StripDay, name: string): string {
  const parts = s.meals.map((m, i) => `${MEALS[i]} ${m ? m.toLowerCase() : 'not logged'}`);
  return `${name}: ${parts.join(', ')}`;
}

export function weekLine(w: Week): string {
  const eaten = w.healthy + w.okay + w.junk;
  if (!eaten && !w.skipped) return 'Nothing logged this week yet.';
  const parts = [`${w.healthy} healthy`, `${w.okay} okay`, `${w.junk} junk`];
  return `${parts.join(', ')}${w.skipped ? `. ${plural(w.skipped, 'meal')} skipped` : ''}.`;
}

/** A meal answer is complete with a healthy, okay or junk pick, or when it was skipped. */
export function mealProblem(food: Food | null, skipped: boolean): string | null {
  return skipped || food ? null : 'Pick healthy, okay or junk.';
}

export function mealLine(l: MealLog): string {
  if (l.skipped) return 'Skipped';
  return [l.what.trim(), l.food].filter(Boolean).join('. ');
}

/** Minute of day for display at `at`. Exposed for screens. */
export const nowMin = (at: Ms): Min => minOf(at);
