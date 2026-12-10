/** What the Today group asks the notify engine to ring: alarms, the streak saver, reminders with their nudges, and the two Brief pings. */
import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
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

const dayList = (days: readonly boolean[]): Weekday[] => days.flatMap((on, i) => (on ? [i as Weekday] : []));
const channelOf = (a: Pick<Alarm, 'style' | 'vibrate'>) => (a.style === 'Silent' ? 'silent' : a.style === 'Alarm' ? (a.vibrate ? 'alarm' : 'alarm_novib') : 'reminder') as 'silent' | 'alarm' | 'alarm_novib' | 'reminder';

type Ctx = { habits?: HabitsData; today?: TodayData; at: Ms; day: Day };

/** Days an alarm should stay quiet over the next fortnight: the habit is paused by a mode, or already ticked today. */
function skipFor(a: Alarm, c: Ctx): Day[] {
  const skip: Day[] = [];
  const h = a.habitId && c.habits ? c.habits.habits.find((x) => x.id === a.habitId) : undefined;
  if (!h || !c.habits) return skip;
  const modes = c.today?.modeDays ?? {};
  for (let i = 0; i < 14; i++) {
    const k = addDays(c.day, i);
    if (isPaused(h, k, modes)) skip.push(k);
  }
  if (isDone(c.habits, h.id, c.day) && !skip.includes(c.day)) skip.push(c.day);
  return skip;
}

export function planAlarms(snap: Snap, at: Ms): PingRequest[] {
  const data = snap.alarms as AlarmsData | undefined;
  if (!data) return [];
  const c: Ctx = { habits: snap.habits as HabitsData | undefined, today: snap.today as TodayData | undefined, at, day: dayKey(at) };
  const out: PingRequest[] = [];
  for (const a of live(data.alarms)) {
    if (!a.on) continue;
    const days = dayList(a.days);
    if (days.length === 0) continue;
    const base = {
      ownerId: a.id, title: a.label || 'Alarm', to: a.to || 'Main', channel: channelOf(a), kind: a.ping === 'habit' || a.kind === 'saver' ? ('alarm' as const) : ('alarm' as const),
      quiet: a.quietHours ? ('bypass' as const) : ('respect' as const), exact: a.style === 'Alarm', skip: skipFor(a, c),
    };
    if (a.kind === 'saver') {
      // Rings only on an evening when the day is still not lit.
      const lit = c.habits ? dayState(c.habits, c.day, c.today?.modeDays ?? {}) !== 'open' : false;
      const first = lit ? addDays(c.day, 1) : c.day;
      let k = first;
      for (let i = 0; i < 8 && !a.days[weekday(k)]; i++) k = addDays(k, 1);
      const when = atMin(k, a.timeMin);
      if (when <= at) continue;
      out.push({ ...base, key: `alarm:${a.id}:saver`, kind: 'habit', when: { type: 'once', at: when }, skip: undefined, body: 'Tick one habit to keep your flame', to: 'Main' });
      continue;
    }
    if (a.kind === 'interval' && a.endMin !== null && a.gapMin) {
      out.push({ ...base, key: `alarm:${a.id}:interval`, kind: a.ping === 'water' ? 'water' : 'alarm', when: { type: 'interval', fromMin: a.timeMin, toMin: a.endMin, gapMin: a.gapMin, days: days.length === 7 ? undefined : days }, body: a.ping === 'water' ? 'Time for a glass of water' : a.label });
      continue;
    }
    const followUps = a.snooze.times > 0 ? { gapMin: a.snooze.gapMin, times: a.snooze.times } : undefined;
    out.push({
      ...base, key: `alarm:${a.id}:ring`, kind: a.ping === 'medicine' ? 'medicine' : a.ping === 'habit' ? 'habit' : 'alarm',
      when: days.length === 7 ? { type: 'daily', min: a.timeMin } : { type: 'weekly', days, min: a.timeMin },
      body: a.habitId ? 'Time to tick it' : a.label, ...(followUps ? { followUps } : {}),
      ...(a.ping === 'medicine' ? { publicTitle: 'Reminder' } : {}),
    });
  }
  return out;
}

const REMIND_KEY = (r: Reminder, slot: string) => `task:${r.id}:${slot}`;

/** One ping per open reminder at its time, plus its nudge. A done, deleted or past one-off rings nothing. */
export function planReminders(snap: Snap, at: Ms): PingRequest[] {
  const t = snap.tasks as TasksData | undefined;
  if (!t) return [];
  const today = dayKey(at);
  const out: PingRequest[] = [];
  for (const r of live(t.reminders)) {
    if (r.trigger !== 'Time' || r.time === null || isDoneNow(r, today)) continue;
    const linked = r.todoId ? t.todos.find((x) => x.id === r.todoId) : undefined;
    if (linked && (linked.deletedAt !== null || linked.doneAt !== null)) continue;
    const base = { ownerId: r.id, kind: 'task' as const, title: r.title, to: 'Tasks', channel: r.style === 'Silent' ? ('silent' as const) : r.style === 'Alarm' ? ('alarm' as const) : ('reminder' as const), exact: r.style === 'Alarm', category: 'reminder' as const };
    const gap = SNOOZE_MIN[r.snooze];
    const followUps = r.style === 'Alarm' ? { gapMin: gap, times: 3 } : undefined;
    const nudge = NUDGE_MIN[r.nudge];
    const due = dueDate(r, today);
    const next = r.repeat === 'Never' ? r.date : due;
    const nextAt = atMin(next, r.time);
    if (r.repeat === 'Never' || r.date > today) {
      if (nextAt > at) out.push({ ...base, key: REMIND_KEY(r, 'at'), when: { type: 'once', at: nextAt }, body: r.note || 'Due now', ...(followUps ? { followUps } : {}) });
    } else {
      const wk = weekday(r.date);
      const when = r.repeat === 'Every day' ? { type: 'daily' as const, min: r.time } : r.repeat === 'Every week' ? { type: 'weekly' as const, days: [wk], min: r.time } : r.repeat === 'Every month' ? { type: 'monthly' as const, day: Number(r.date.slice(8)), min: r.time } : { type: 'yearly' as const, month: Number(r.date.slice(5, 7)), day: Number(r.date.slice(8)), min: r.time };
      out.push({ ...base, key: REMIND_KEY(r, 'repeat'), when, body: r.note || 'Due now', ...(followUps ? { followUps } : {}) });
    }
    if (nudge > 0 && nextAt - nudge * 60_000 > at) out.push({ ...base, key: REMIND_KEY(r, 'nudge'), when: { type: 'once', at: nextAt - nudge * 60_000 }, body: `In ${nudge >= 60 ? '1 hour' : `${nudge} min`}`, exact: false });
  }
  return out;
}

/** The morning and night Brief, at the times chosen in Pings. */
export function planBrief(snap: Snap, _at: Ms): PingRequest[] {
  const p = snap.pings as PingsData | undefined;
  if (!p || !p.briefOn) return [];
  const out: PingRequest[] = [
    { key: 'brief:today:morning', kind: 'brief', ownerId: 'today', when: { type: 'daily', min: p.briefMin }, title: 'Morning brief', body: 'Your day, in a minute', to: 'Brief', params: { part: 'morning' }, digest: true },
  ];
  if (p.nightOn) out.push({ key: 'brief:today:night', kind: 'brief', ownerId: 'today', when: { type: 'daily', min: p.nightMin }, title: 'Night brief', body: 'How the day went', to: 'Brief', params: { part: 'night' }, digest: true });
  return out;
}

registerPlanner('alarms', ['alarms', 'habits', 'today'], planAlarms);
registerPlanner('tasks', ['tasks'], planReminders);
registerPlanner('brief', ['pings'], planBrief);
registerPlanner('alarm-test', [], (_s, at) => { const t = currentTest(at); return t ? [t] : []; });
