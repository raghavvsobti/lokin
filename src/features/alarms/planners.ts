/** What the Today group asks the notify engine to ring: alarms, the streak saver, reminders with their nudges, and the two Brief pings. */
import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { stat } from '@/lib/stats';
import type { PingsData } from '@/lib/notify';
import { addDays, atMin, dayKey, weekday, type Day, type Ms, type Weekday } from '@/lib/time';
import type { HabitsData } from '@/features/habits/types';
import { dayState, isDone, isPaused } from '@/features/habits/streak';
import type { TodayData } from '@/features/today/types';
import type { TasksData, Reminder } from '@/features/tasks/types';
import { NUDGE_MIN, SNOOZE_MIN } from '@/features/tasks/types';
import { dueDate, isDoneNow } from '@/features/tasks/due';
import type { Alarm, AlarmsData } from './store';
import { currentTest } from './actions';
import { roast, topicOf, type RoastLang, type Topic } from './lines';

const dayList = (days: readonly boolean[]): Weekday[] => days.flatMap((on, i) => (on ? [i as Weekday] : []));
const channelOf = (a: Pick<Alarm, 'style' | 'vibrate'>) => (a.style === 'Silent' ? 'silent' : a.style === 'Alarm' ? (a.vibrate ? 'alarm' : 'alarm_novib') : 'reminder') as 'silent' | 'alarm' | 'alarm_novib' | 'reminder';

/** What the alarm planner reads from other features (through their stats). Tests pass fakes. */
export type AlarmReads = { isDayOff: (d: Day) => boolean; waterDone: () => boolean };

const statReads = (at: Ms): AlarmReads => ({
  isDayOff: (d) => stat('calendar.isDayOff', d, at) === true,
  waterDone: () => {
    const goal = stat('water.goalMl', undefined, at);
    const drunk = stat('water.todayMl', undefined, at);
    return !!goal && drunk !== null && drunk >= goal;
  },
});
const NO_READS: AlarmReads = { isDayOff: () => false, waterDone: () => false };

/** The words a ring carries: the topic and own line for the ring screen, and roasts for repeats that are plain notifications. */
function talk(topic: Topic, lang: RoastLang, times: number, day: Day, line?: string): Pick<PingRequest, 'topic' | 'line' | 'followBodies'> {
  const pick = Number(day.slice(8));
  const again = Array.from({ length: times }, (_, i) => roast(topic, lang, i + 1, pick)).filter((x): x is string => x !== null);
  return { topic, ...(line?.trim() ? { line: line.trim() } : {}), ...(again.length ? { followBodies: again } : {}) };
}

/** The sound a ring carries when the person picked one. A silent one has none. */
export const soundOf = (a: { style: string; sound?: string; soundName?: string }): Pick<PingRequest, 'sound' | 'soundName'> =>
  (a.style === 'Silent' || !a.sound || a.sound === 'default' ? {} : { sound: a.sound, soundName: a.soundName ?? '' });

type Ctx = { habits?: HabitsData; today?: TodayData; at: Ms; day: Day; reads: AlarmReads };

/**
 * Days an alarm should stay quiet over the next fortnight: a day off in the Calendar (Skip on
 * holidays, C13), today once the water goal is met (interval water alarm), the habit paused by a
 * mode, or the habit already ticked today.
 */
function skipFor(a: Alarm, c: Ctx): Day[] {
  const skip: Day[] = [];
  const add = (k: Day) => { if (!skip.includes(k)) skip.push(k); };
  if (a.skipHolidays) for (let i = 0; i < 14; i++) { const k = addDays(c.day, i); if (c.reads.isDayOff(k)) add(k); }
  if (a.kind === 'interval' && a.ping === 'water' && c.reads.waterDone()) add(c.day);
  const h = a.habitId && c.habits ? c.habits.habits.find((x) => x.id === a.habitId) : undefined;
  if (!h || !c.habits) return skip;
  const modes = c.today?.modeDays ?? {};
  for (let i = 0; i < 14; i++) {
    const k = addDays(c.day, i);
    if (isPaused(h, k, modes)) add(k);
  }
  if (isDone(c.habits, h.id, c.day)) add(c.day);
  return skip;
}

export function planAlarms(snap: Snap, at: Ms, reads: AlarmReads = NO_READS): PingRequest[] {
  const data = snap.alarms as AlarmsData | undefined;
  if (!data) return [];
  const c: Ctx = { habits: snap.habits as HabitsData | undefined, today: snap.today as TodayData | undefined, at, day: dayKey(at), reads };
  const out: PingRequest[] = [];
  for (const a of live(data.alarms)) {
    if (!a.on) continue;
    const days = dayList(a.days);
    if (days.length === 0) continue;
    const base = {
      ownerId: a.id, title: a.label || 'Alarm', to: a.to || 'Main', channel: channelOf(a), kind: 'alarm' as const,
      // Medicine always rings (Q-N5): its kind says bypass, so an alarm of that kind must not override it.
      quiet: a.quietHours || a.ping === 'medicine' ? ('bypass' as const) : ('respect' as const), exact: a.style === 'Alarm', skip: skipFor(a, c), ...soundOf(a),
    };
    if (a.kind === 'saver') {
      // Rings only on an evening when the day is still not lit.
      const lit = c.habits ? dayState(c.habits, c.day, c.today?.modeDays ?? {}) !== 'open' : false;
      const first = lit ? addDays(c.day, 1) : c.day;
      let k = first;
      for (let i = 0; i < 8 && !a.days[weekday(k)]; i++) k = addDays(k, 1);
      const when = atMin(k, a.timeMin);
      if (when <= at) continue;
      const { skip: _s, ...noSkip } = base;
      out.push({ ...noSkip, key: `alarm:${a.id}:saver`, kind: 'habit', when: { type: 'once', at: when }, body: 'Tick one habit to keep your flame', to: 'Main' });
      continue;
    }
    if (a.kind === 'interval' && a.endMin !== null && a.gapMin) {
      out.push({ ...base, key: `alarm:${a.id}:interval`, kind: a.ping === 'water' ? 'water' : 'alarm', when: { type: 'interval', fromMin: a.timeMin, toMin: a.endMin, gapMin: a.gapMin, days: days.length === 7 ? undefined : days }, body: a.ping === 'water' ? 'Time for a glass of water' : a.label });
      continue;
    }
    // Snooze follow-ups, or "Ring again until I tick it" with snooze off: 3 more at 5 minutes (C12). A tick skips today, so they go too.
    const followUps = a.snooze.times > 0 ? { gapMin: a.snooze.gapMin, times: a.snooze.times } : a.ringUntilTicked ? { gapMin: 5, times: 3 } : undefined;
    out.push({
      ...base, key: `alarm:${a.id}:ring`, kind: a.ping === 'medicine' ? 'medicine' : a.ping === 'habit' ? 'habit' : 'alarm',
      when: days.length === 7 ? { type: 'daily', min: a.timeMin } : { type: 'weekly', days, min: a.timeMin },
      body: a.line?.trim() || (a.habitId ? 'Time to tick it' : a.label), ...(followUps ? { followUps } : {}), ...talk(topicOf(a.label, a.ping, a.timeMin), data.roast ?? 'Hinglish', followUps?.times ?? 0, c.day, a.line),
      // A habit alarm opens that habit (C10).
      ...(a.habitId ? { to: 'Habit', params: { id: a.habitId }, category: 'habit' as const } : {}),
      ...(a.ping === 'medicine' ? { publicTitle: 'Reminder' } : {}),
    });
  }
  return out;
}

/** A repeating reminder that starts further out than this rings once at its start, then repeats from the next reconcile. */
const SKIP_MAX = 400;

const REMIND_KEY = (r: Reminder, slot: string) => `task:${r.id}:${slot}`;

/** One ping per open reminder at its time, plus its nudge. A done, deleted or past one-off rings nothing. */
export function planReminders(snap: Snap, at: Ms): PingRequest[] {
  const t = snap.tasks as TasksData | undefined;
  if (!t) return [];
  const today = dayKey(at);
  const out: PingRequest[] = [];
  for (const r of live(t.reminders)) {
    if (r.trigger !== 'Time' || r.time === null) continue;
    const repeating = r.repeat !== 'Never';
    // A ticked one-off is over. A ticked repeating one only skips today: its schedule goes on (Tasks spec 2).
    if (!repeating && isDoneNow(r, today)) continue;
    const linked = r.todoId ? t.todos.find((x) => x.id === r.todoId) : undefined;
    if (linked && (linked.deletedAt !== null || linked.doneAt !== null)) continue;
    const base = { ownerId: r.id, kind: 'task' as const, title: r.title, to: 'Tasks', channel: r.style === 'Silent' ? ('silent' as const) : r.style === 'Alarm' ? ('alarm' as const) : ('reminder' as const), exact: r.style === 'Alarm', category: 'reminder' as const, ...soundOf(r), ...(r.style === 'Alarm' ? talk(topicOf(r.title), (snap.alarms as AlarmsData | undefined)?.roast ?? 'Hinglish', 3, today) : {}) };
    const gap = SNOOZE_MIN[r.snooze];
    const followUps = r.style === 'Alarm' ? { gapMin: gap, times: 3 } : undefined;
    const nudge = NUDGE_MIN[r.nudge];
    const next = repeating ? dueDate(r, today) : r.date;
    const nextAt = atMin(next, r.time);
    if (!repeating || r.date > addDays(today, SKIP_MAX)) {
      if (nextAt > at) {
        out.push({ ...base, key: REMIND_KEY(r, 'at'), when: { type: 'once', at: nextAt }, body: r.note || 'Due now', ...(followUps ? { followUps } : {}) });
      }
    } else {
      const wk = weekday(r.date);
      const when = r.repeat === 'Every day' ? { type: 'daily' as const, min: r.time } : r.repeat === 'Every week' ? { type: 'weekly' as const, days: [wk], min: r.time } : r.repeat === 'Every month' ? { type: 'monthly' as const, day: Number(r.date.slice(8)), min: r.time } : { type: 'yearly' as const, month: Number(r.date.slice(5, 7)), day: Number(r.date.slice(8)), min: r.time };
      // Days before the first date, and today once ticked, have no ring. A first date still ahead rings
      // as its own one-off, so it holds even when the app is not opened before then.
      const skip: Day[] = [];
      for (let k = today; k <= r.date && r.date > today; k = addDays(k, 1)) skip.push(k);
      if (r.date > today) out.push({ ...base, key: REMIND_KEY(r, 'at'), when: { type: 'once', at: atMin(r.date, r.time) }, body: r.note || 'Due now', ...(followUps ? { followUps } : {}) });
      if (isDoneNow(r, today) && !skip.includes(today)) skip.push(today);
      out.push({ ...base, key: REMIND_KEY(r, 'repeat'), when, ...(skip.length ? { skip } : {}), body: r.note || 'Due now', ...(followUps ? { followUps } : {}) });
    }
    // `next` is already the next open occurrence (a repeat ticked today points at its next day).
    const nudgeAt = nextAt - nudge * 60_000;
    if (nudge > 0 && nudgeAt > at) out.push({ ...base, key: REMIND_KEY(r, 'nudge'), when: { type: 'once', at: nudgeAt }, body: `In ${nudge >= 60 ? '1 hour' : `${nudge} min`}`, exact: false });
  }
  return out;
}

/**
 * The morning and night Brief, at the times chosen in Pings. The Brief is what digest kinds fold into,
 * so it is never a digest itself: marked as one, the engine dropped it whenever the Daily brief was on.
 */
export function planBrief(snap: Snap, _at: Ms): PingRequest[] {
  const p = snap.pings as PingsData | undefined;
  if (!p || !p.briefOn) return [];
  const out: PingRequest[] = [
    { key: 'brief:today:morning', kind: 'brief', ownerId: 'today', when: { type: 'daily', min: p.briefMin }, title: 'Morning brief', body: 'Your day, in a minute', to: 'Brief', params: { part: 'morning' } },
  ];
  if (p.nightOn) out.push({ key: 'brief:today:night', kind: 'brief', ownerId: 'today', when: { type: 'daily', min: p.nightMin }, title: 'Night brief', body: 'How the day went', to: 'Brief', params: { part: 'night' } });
  return out;
}

registerPlanner('alarms', ['alarms', 'habits', 'today', 'calendar', 'water'], (snap, at) => planAlarms(snap, at, statReads(at)));
registerPlanner('tasks', ['tasks', 'alarms'], planReminders);
registerPlanner('brief', ['pings'], planBrief);
registerPlanner('alarm-test', [], (_s, at) => { const t = currentTest(at); return t ? [t] : []; });
