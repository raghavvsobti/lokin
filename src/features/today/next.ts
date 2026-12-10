/* eslint-disable no-restricted-imports, no-restricted-syntax -- reads the calendar and squad stores until Calendar publishes its next event as a stat */
import { eventDaysInMonth, useCalendar, type CalEvent } from '@/features/calendar/store';
import { useSquad } from '@/features/squad/store';
import { addDays, fmtTime, shortDue, today as todayKey } from './dates';

export type NextEvent = { title: string; when: string; date: string; time: number | null };

/** The next plan from the calendar, today first. */
export function useNextEvent(): NextEvent | null {
  const events = useCalendar((s) => s.events);
  return nextEvent(events);
}

export function nextEvent(events: CalEvent[]): NextEvent | null {
  const now = todayKey();
  const d = new Date();
  const mins = d.getHours() * 60 + d.getMinutes();
  let best: NextEvent | null = null;
  for (const e of events) {
    for (let i = 0; i < 3; i++) {
      const y = d.getFullYear() + Math.floor((d.getMonth() + i) / 12);
      const m = (d.getMonth() + i) % 12;
      const day = eventDaysInMonth(e, y, m).find((k) => k > now || (k === now && (e.time == null || e.time >= mins)));
      if (!day) continue;
      const cand: NextEvent = { title: e.title, date: day, time: e.time, when: day === now ? (e.time == null ? 'All day' : fmtTime(e.time)) : `${shortDue(day)}${e.time == null ? '' : `, ${fmtTime(e.time)}`}` };
      if (!best || cand.date < best.date || (cand.date === best.date && (cand.time ?? 0) < (best.time ?? 0))) best = cand;
      break;
    }
  }
  return best;
}

/** Birthdays at the coming midnight (people whose birthday is tomorrow). */
export function useTonight(): { id: string; name: string }[] {
  const people = useSquad((s) => s.people);
  const t = addDays(todayKey(), 1);
  const [, m, dd] = t.split('-').map(Number);
  return people.filter((p) => p.birthday && p.birthday.d === dd && p.birthday.m === m - 1).map((p) => ({ id: p.id, name: p.name.split(' ')[0] }));
}
