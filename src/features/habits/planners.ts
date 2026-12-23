/** A heads-up a few minutes before each habit starts. */
import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { habitLead, touchy } from '@/features/nudges/tone';
import { nothingTicked, toneOf } from '@/features/nudges/read';
import { addDays, atMin, dayKey, type Day, type Min, type Ms, type Weekday } from '@/lib/time';
import type { TodayData } from '@/features/today/types';
import { rangeText } from './timeline';
import { isDone, isOptional, isSkipped, scheduledOn } from './streak';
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
  const tone = toneOf(snap);
  const blank = nothingTicked(snap, at);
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
      // Optional because of the kind of day (a fast, a holiday): no heads-up then.
      if (!scheduledOn(h, k, modes) || isSkipped(data, h.id, k) || (modes[k] && isOptional(h, k, modes))) skip.push(k);
    }
    if (isDone(data, h.id, today) && !skip.includes(today)) skip.push(today);
    // Savage speaks only today, and only while nothing is ticked: that ring is its own one-off request.
    // The repeating ping keeps Cheeky wording, so a day with a tick never gets a Savage line.
    const ringAt = atMin(today, min);
    const savageToday = tone === 'Savage' && blank && !touchy(h.name) && ringAt > at && !skip.includes(today) && !isDone(data, h.id, today);
    const text = habitLead(tone === 'Savage' ? 'Cheeky' : tone, { name: h.name, lead, range: rangeText(h) });
    out.push({
      key: `habit:${h.id}:lead`, kind: 'habit', ownerId: h.id,
      when: days.length === 7 ? { type: 'daily', min: min as Min } : { type: 'weekly', days, min: min as Min },
      skip: savageToday ? [...skip, today] : skip, title: text.title, body: text.body,
      to: 'Habit', params: { id: h.id }, category: 'habit',
    });
    if (savageToday) {
      const hot = habitLead('Savage', { name: h.name, lead, range: rangeText(h), savage: true });
      out.push({
        key: `habit:${h.id}:lead:today`, kind: 'habit', ownerId: h.id, when: { type: 'once', at: ringAt },
        title: hot.title, body: hot.body, to: 'Habit', params: { id: h.id }, category: 'habit',
      });
    }
  }
  return out;
}

registerPlanner('habit-lead', ['habits', 'today', 'alarms', 'nudges'], planHabitLeads);
