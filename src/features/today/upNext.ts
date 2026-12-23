import { formatTime } from '@/lib/format';
import type { Min } from '@/lib/time';

/** The next thing with a clock time today, across habits, reminders, medicine and the calendar. Pure. */
export type UpKind = 'habit' | 'reminder' | 'medicine' | 'event';
export type UpItem = { kind: UpKind; title: string; at: Min; /** The habit or reminder it is, when the caller gave one. */ id?: string };

export type UpFacts = {
  nowMin: Min;
  /** Habits scheduled today. Done ones are skipped. */
  habits: { id?: string; name: string; time: Min; done: boolean }[];
  /** Reminders due today. `time` is null for any time that day. */
  reminders: { id?: string; title: string; time: Min | null; done: boolean }[];
  /** Medicine with times today and how many doses are already taken (the earliest slots go first). */
  meds: { name: string; times: readonly Min[]; taken: number }[];
  /** Calendar events today. `time` is null for all day. */
  events: { title: string; time: Min | null }[];
};

/** On a tie the thing you act on first wins: medicine, then habit, reminder, event. */
const TIE: Record<UpKind, number> = { medicine: 0, habit: 1, reminder: 2, event: 3 };

/** Every thing still ahead (at or after now) with a time today, earliest first. */
export function upcoming(f: UpFacts): UpItem[] {
  const out: UpItem[] = [];
  for (const h of f.habits) if (!h.done && h.time >= f.nowMin) out.push({ kind: 'habit', title: h.name, at: h.time, ...(h.id ? { id: h.id } : {}) });
  for (const r of f.reminders) if (!r.done && r.time !== null && r.time >= f.nowMin) out.push({ kind: 'reminder', title: r.title, at: r.time, ...(r.id ? { id: r.id } : {}) });
  for (const m of f.meds) {
    const left = [...m.times].sort((a, b) => a - b).slice(Math.max(0, m.taken));
    for (const t of left) if (t >= f.nowMin) out.push({ kind: 'medicine', title: m.name, at: t });
  }
  for (const e of f.events) if (e.time !== null && e.time >= f.nowMin) out.push({ kind: 'event', title: e.title, at: e.time });
  return out.sort((a, b) => a.at - b.at || TIE[a.kind] - TIE[b.kind]);
}

/** The single next thing, or null when nothing with a time is left today. */
export function nextUp(f: UpFacts): UpItem | null {
  return upcoming(f)[0] ?? null;
}

/** `Next: Gym at 6:30 pm` */
export function upNextLine(item: UpItem): string {
  return `Next: ${item.title} at ${formatTime(item.at)}`;
}
