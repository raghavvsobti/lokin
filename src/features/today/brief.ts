/** The Brief, built from a snapshot. Pure: no store reads, no clock. */
import { formatTime, plural } from '@/lib/format';
import type { Min } from '@/lib/time';

export type BriefPart = 'morning' | 'night';
export type BriefLine = { id: string; text: string; to?: string; params?: Record<string, string> };
export type BriefHabit = { id: string; name: string; time: Min; done: boolean };
export type BriefEvent = { title: string; time: Min | null };

/** Everything the builder reads. A field of `null` means that part has no data and its line is skipped. */
export type BriefInput = {
  habits: BriefHabit[];
  /** Habits scheduled tomorrow, for the night line. */
  tomorrowHabits: { name: string; time: Min }[];
  /** 'Normal' or the mode name, with its sub text. */
  mode: { name: string; sub: string } | null;
  /** Habits paused by a mode do not appear in `habits`. */
  restDay: boolean;
  streak: { n: number; lit: boolean; needed: number; done: number; freezes: number };
  events: BriefEvent[];
  tomorrowEvent: BriefEvent | null;
  mainQuest: { id: string; title: string; stepsLeft: number } | null;
  tasksDue: number;
  tasksLate: number;
  remindersDue: number;
  medicine: { name: string; time: Min } | null;
  dosesOpen: number | null;
  call: { name: string; pronoun: 'her' | 'him' | 'them' | null } | null;
  birthdayToday: string | null;
  birthdayTomorrow: string | null;
  water: { goalMl: number; drunkMl: number } | null;
  /** Total number of habits, scheduled or not. 0 gives the empty brief. */
  habitCount: number;
};

export type Brief = { title: string; sub: string; lines: BriefLine[]; cta: { label: string; to: string } };

export const MAX_LINES = 5;

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** 7:00 for a habit. The am or pm is left off. */
export function clockShort(min: Min): string {
  const h = Math.floor(min / 60) % 24;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(min % 60).padStart(2, '0')}`;
}

/** Names with commas and "and": "a", "a and b", "a, b and c". */
export const joinAnd = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Litres with up to two decimals: 1.25, 1, 0.5. */
export function litreText(ml: number): string {
  const l = Math.round(ml / 10) / 100;
  return `${parseFloat(l.toFixed(2))} ${l === 1 ? 'litre' : 'litres'}`;
}

type Make = () => BriefLine | BriefLine[] | null;
const safely = (make: Make): BriefLine[] => {
  try {
    const r = make();
    return r ? (Array.isArray(r) ? r : [r]) : [];
  } catch {
    return [];
  }
};

function morning(i: BriefInput, nowMin: Min): BriefLine[] {
  const out: BriefLine[] = [];
  out.push(...safely(() => (i.mode && i.mode.name !== 'Normal' ? { id: 'M1', text: i.mode.sub } : null)));
  out.push(...safely(() => {
    const open = i.habits.filter((h) => !h.done && h.time >= nowMin).sort((a, b) => a.time - b.time || a.name.localeCompare(b.name));
    if (open.length === 0) return null;
    const [a, b] = open;
    return { id: 'M2', text: b ? `${a.name} at ${clockShort(a.time)}, then ${lower(b.name)}.` : `${a.name} at ${clockShort(a.time)}.`, to: 'Habit', params: { id: a.id } };
  }));
  out.push(...safely(() => i.events.slice(0, 2).map((e, n) => ({ id: `M3-${n}`, text: e.time === null ? `${e.title} is on today.` : `${e.title} at ${formatTime(e.time)}.`, to: 'Calendar' }))));
  out.push(...safely(() => {
    if (i.mainQuest) return { id: 'M4', text: `Main quest: ${i.mainQuest.title}, ${plural(i.mainQuest.stepsLeft, 'step')} left.`, to: 'Todo', params: { id: i.mainQuest.id } };
    if (i.tasksDue > 0 || i.tasksLate > 0) {
      const due = i.tasksDue > 0 ? `${plural(i.tasksDue, 'task')} due today.` : '';
      const late = i.tasksLate > 0 ? `${i.tasksLate} late.` : '';
      return { id: 'M4', text: [due, late].filter(Boolean).join(' '), to: 'Todo' };
    }
    return null;
  }));
  out.push(...safely(() => (i.medicine ? { id: 'M5', text: `${i.medicine.name} at ${formatTime(i.medicine.time)}.`, to: 'Medicine' } : null)));
  out.push(...safely(() => (i.call ? { id: 'M6', text: `${i.call.name} thinks you ghosted ${i.call.pronoun ?? 'them'}.`, to: 'Squad' } : null)));
  out.push(...safely(() => {
    if (i.birthdayToday) return { id: 'M7', text: `It's ${i.birthdayToday}'s birthday today.`, to: 'Squad' };
    if (i.birthdayTomorrow) return { id: 'M7', text: `${i.birthdayTomorrow} turns a year older at midnight.`, to: 'Squad' };
    return null;
  }));
  out.push(...safely(() => (i.water && i.water.goalMl > 0 && nowMin >= 720 ? { id: 'M8', text: `${litreText(i.water.drunkMl).replace(/ litres?$/, '')} of ${litreText(i.water.goalMl)} so far.`, to: 'Water' } : null)));
  return out;
}

function night(i: BriefInput): BriefLine[] {
  const out: BriefLine[] = [];
  out.push(...safely(() => {
    if (i.restDay) return { id: 'N1', text: 'Rest day. Streak is safe.' };
    if (i.streak.lit) return { id: 'N1', text: `Streak is lit. ${plural(i.streak.n, 'day')} strong.` };
    const k = Math.max(1, i.streak.needed - i.streak.done);
    const base = k === 1 ? 'Streak is not lit yet. One more tick.' : `Streak is not lit yet. ${k} more ticks.`;
    return { id: 'N1', text: i.streak.freezes > 0 ? `${base} A freeze has your back.` : base };
  }));
  out.push(...safely(() => {
    const open = i.habits.filter((h) => !h.done).sort((a, b) => a.time - b.time);
    if (open.length === 0) return null;
    const names = open.map((h, n) => (n ? lower(h.name) : h.name));
    const head = open.length > 3 ? [names[0], names[1], `${open.length - 2} more`] : names;
    return { id: 'N2', text: `${open.length > 3 ? joinAnd(head) : joinAnd(names)} ${open.length === 1 ? 'is' : 'are'} still open.`, to: 'Habit', params: { id: open[0].id } };
  }));
  out.push(...safely(() => {
    const parts: string[] = [];
    if (i.tasksDue > 0) parts.push(`${plural(i.tasksDue, 'task')} still due.`);
    if (i.remindersDue > 0) parts.push(`${plural(i.remindersDue, 'reminder')} not ticked.`);
    return parts.length ? { id: 'N3', text: parts.join(' '), to: i.tasksDue > 0 ? 'Todo' : 'Tasks' } : null;
  }));
  out.push(...safely(() => {
    if (!i.water || i.water.goalMl <= 0) return null;
    const left = Math.max(0, i.water.goalMl - i.water.drunkMl);
    return { id: 'N4', text: left > 0 ? `${litreText(left)} of water to go.` : 'Water goal done.', to: 'Water' };
  }));
  out.push(...safely(() => (i.dosesOpen && i.dosesOpen > 0 ? { id: 'N5', text: `${plural(i.dosesOpen, 'dose')} still open.`, to: 'Medicine' } : null)));
  out.push(...safely(() => {
    const first = [...i.tomorrowHabits].sort((a, b) => a.time - b.time)[0];
    const ev = i.tomorrowEvent && i.tomorrowEvent.time !== null ? i.tomorrowEvent : null;
    if (ev && ev.time !== null && (!first || ev.time < first.time)) return { id: 'N6', text: `Tomorrow starts with ${ev.title} at ${formatTime(ev.time)}.` };
    return first ? { id: 'N6', text: `Tomorrow starts at ${formatTime(first.time)}.` } : null;
  }));
  return out;
}

/** Morning plan or night review. At most five lines, in priority order. */
export function buildBrief(part: BriefPart, input: BriefInput, nowMin: Min): Brief {
  const planned = input.habits.length;
  const done = input.habits.filter((h) => h.done).length;
  if (input.habitCount === 0 && input.tasksDue === 0 && !input.mainQuest) {
    return {
      title: part === 'morning' ? 'Morning, icon' : 'Night, legend', sub: part === 'morning' ? '' : '0 of 0 done',
      lines: [{ id: 'M9', text: 'Nothing planned yet. Add a habit.' }], cta: { label: 'Add a habit', to: 'HabitAdd' },
    };
  }
  const lines = (part === 'morning' ? morning(input, nowMin) : night(input)).slice(0, MAX_LINES);
  if (part === 'morning' && lines.length === 0) lines.push({ id: 'M9', text: 'Clear day. Make it count.' });
  return {
    title: part === 'morning' ? 'Morning, icon' : 'Night, legend',
    sub: part === 'morning' ? '' : `${done} of ${planned} done`,
    lines, cta: { label: part === 'morning' ? 'Let’s go' : 'Log off', to: 'Main' },
  };
}
