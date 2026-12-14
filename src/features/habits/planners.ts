/** A heads-up a few minutes before each habit starts. */
import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { addDays, dayKey, type Day, type Min, type Ms, type Weekday } from '@/lib/time';
import type { TodayData } from '@/features/today/types';
import { rangeText } from './timeline';
import { isDone, isSkipped, scheduledOn } from './streak';
import type { Habit, HabitsData } from './types';

/** The part of an alarm this planner reads. */
type AlarmLike = { on: boolean; habitId?: string | null; timeMin: Min; deletedAt: Ms | null };

const FORT = 14;

/**
 * One repeating ping per habit, `lead` minutes before it starts, on the days it is planned. A tick
 * today, a skip, a paused day or a day mode that pauses it leaves that day out. When the habit's own
 * alarm rings at the same minute, that alarm is enough.
 */
export function planHabitLeads(snap: Snap, at: Ms): PingRequest[] {
  const data = snap.habits as HabitsData | undefined;
  const lead = (snap.nudges as { habitLead?: number } | undefined)?.habitLead ?? 10;
  if (!data || lead <= 0) return [];
  const modes = (snap.today as TodayData | undefined)?.modeDays ?? {};
  const alarms = ((snap.alarms as { alarms?: AlarmLike[] } | undefined)?.alarms ?? []).filter((a) => a.on && a.deletedAt === null && !!a.habitId);
  const today = dayKey(at);
  const out: PingRequest[] = [];
  for (const h of live(data.habits)) {
    const min = h.time - lead;
    if (h.archivedAt !== null || min < 0) continue;
    if (alarms.some((a) => a.habitId === h.id && a.timeMin === min)) continue;
    const days = h.days.flatMap((on, i) => (on ? [i as Weekday] : []));
    if (!days.length) continue;
    const skip: Day[] = [];
    for (let i = 0; i < FORT; i++) {
      const k = addDays(today, i);
      if (!scheduledOn(h, k, modes) || isSkipped(data, h.id, k)) skip.push(k);
    }
    if (isDone(data, h.id, today) && !skip.includes(today)) skip.push(today);
    out.push({
      key: `habit:${h.id}:lead`, kind: 'habit', ownerId: h.id,
      when: days.length === 7 ? { type: 'daily', min: min as Min } : { type: 'weekly', days, min: min as Min },
      skip, title: `${h.name} in ${lead} min`, body: `${rangeText(h)}. Tap to open.`,
      to: 'Habit', params: { id: h.id }, category: 'habit',
    });
  }
  return out;
}

registerPlanner('habit-lead', ['habits', 'today', 'alarms', 'nudges'], planHabitLeads);
