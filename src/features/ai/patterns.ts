/**
 * What a good friend would notice, worked out on the phone with no model: which habit is slipping,
 * which weekday breaks it, what is late, who has gone quiet. The chat screen shows these, the two
 * daily check-ins carry the top one, and the prompt starts from them.
 */
import { registry } from '@/lib/registry';
import type { StoreName } from '@/lib/store';
import { addDays, dayKey, minOf, weekday, type Day, type Ms } from '@/lib/time';

import { dayNow, planOf } from './dayNow';
import { read } from './stat';

const NAMES = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];

type HabitRow = { id: string; name: string; time: number; days: boolean[]; activeFrom: Day; archivedAt: number | null; deletedAt: number | null };
type TickRow = { habitId: string; day: Day; deletedAt: number | null };

export type HabitReport = {
  id: string; name: string; time: number; plannedToday: boolean; doneToday: boolean;
  /** Free to leave open today. */
  optional?: boolean;
  /** Last 14 days before today. */
  done: number; planned: number;
  /** A weekday it was missed at least three of the last four times, while other days go fine. */
  weakDay: number | null;
};

const snapOf = <T,>(name: string): T | undefined => registry.get(name as StoreName)?.snapshot() as T | undefined;

/** How each habit has gone. Pure, given the two lists. */
export function habitReports(habits: readonly HabitRow[], ticks: readonly TickRow[], today: Day): HabitReport[] {
  const did = new Set(ticks.filter((t) => t.deletedAt === null).map((t) => `${t.habitId}|${t.day}`));
  return habits.filter((h) => h.deletedAt === null && h.archivedAt === null).map((h) => {
    const on = (d: Day) => d >= h.activeFrom && h.days[weekday(d)] === true;
    const past = Array.from({ length: 28 }, (_, i) => addDays(today, -(i + 1))).filter(on);
    const recent = past.filter((d) => d >= addDays(today, -14));
    const rate = (list: Day[]) => (list.length ? list.filter((d) => did.has(`${h.id}|${d}`)).length / list.length : 1);
    let weakDay: number | null = null;
    for (let w = 0; w < 7; w++) {
      const those = past.filter((d) => weekday(d) === w);
      if (those.length >= 4 && rate(those) <= 0.25 && rate(past.filter((d) => weekday(d) !== w)) >= 0.6) weakDay = w;
    }
    return {
      id: h.id, name: h.name, time: h.time, plannedToday: on(today), doneToday: did.has(`${h.id}|${today}`),
      done: recent.filter((d) => did.has(`${h.id}|${d}`)).length, planned: recent.length, weakDay,
    };
  });
}

export function reports(at: Ms): HabitReport[] {
  const h = snapOf<{ habits?: HabitRow[]; ticks?: TickRow[] }>('habits');
  const plan = new Map(planOf(at).map((p) => [p.id, p]));
  // Today follows the day plan: a paused, skipped or optional habit is not something to chase.
  return habitReports(h?.habits ?? [], h?.ticks ?? [], dayKey(at)).map((r) => {
    const p = plan.get(r.id);
    return p ? { ...r, plannedToday: p.need !== 'Off', ...(p.need === 'Optional' ? { optional: true } : null) } : r;
  });
}

export { read };

export type Insight = { id: string; area: StoreName; /** English, then Hinglish. */ en: string; hi: string; /** What tapping it asks Flick. */ ask: string };

/** What stands out right now, most useful first. Areas the person switched off are left out. */
export function insights(at: Ms, hide: readonly string[] = []): Insight[] {
  const out: Insight[] = [];
  const min = minOf(at);
  const list = reports(at);
  const day = dayNow(dayKey(at), at);
  const open = list.filter((h) => h.plannedToday && !h.optional && !h.doneToday && h.time <= min);
  if (open.length === 1) out.push({ id: 'open', area: 'habits', en: `${open[0]!.name} is still open today.`, hi: `${open[0]!.name} abhi bhi baaki hai.`, ask: `${open[0]!.name} is still open today. Help me get it done.` });
  if (open.length > 1) out.push({ id: 'open', area: 'habits', en: `${open.length} habits are past their time: ${open.slice(0, 3).map((h) => h.name).join(', ')}.`, hi: `${open.length} cheezein baaki hain: ${open.slice(0, 3).map((h) => h.name).join(', ')}.`, ask: 'Which of my open habits should I do first, and what is the smallest version of each?' });
  const late = read('tasks.late', undefined as never, at) ?? 0;
  if (late > 0) out.push({ id: 'late', area: 'tasks', en: late === 1 ? 'One task is late.' : `${late} tasks are late.`, hi: late === 1 ? 'Ek kaam late hai.' : `${late} kaam late hain. Kitna taalega?`, ask: 'Go through my late tasks with me. Do, move or drop each one.' });
  const slip = list.filter((h) => h.planned >= 5 && h.done / h.planned < 0.5).sort((a, b) => a.done / a.planned - b.done / b.planned)[0];
  if (slip) out.push({ id: 'slip', area: 'habits', en: `${slip.name}: ${slip.done} of ${slip.planned} in two weeks. The plan may be wrong, not you.`, hi: `${slip.name}: do hafte mein ${slip.done} of ${slip.planned}. Plan badalna padega.`, ask: `${slip.name} is slipping: ${slip.done} of ${slip.planned} in two weeks. What should I change?` });
  const weak = list.find((h) => h.weakDay !== null);
  if (weak) out.push({ id: 'weakday', area: 'habits', en: `${weak.name} keeps dying on ${NAMES[weak.weakDay!]}.`, hi: `${weak.name} har ${NAMES[weak.weakDay!]!.slice(0, -1)} ko gayab.`, ask: `I keep missing ${weak.name} on ${NAMES[weak.weakDay!]}. Why might that be, and what do I change?` });
  const goal = read('water.goalMl', undefined as never, at);
  const drunk = read('water.todayMl', undefined as never, at) ?? 0;
  const share = Math.min(1, Math.max(0, (min - 480) / 780));
  if (goal && day.have !== 'No water' && min > 720 && drunk < goal * share * 0.6) out.push({ id: 'water', area: 'water', en: `Water: ${drunk} of ${goal} ml. You are behind.`, hi: `Paani: ${drunk} of ${goal} ml. Kishmish banega kya?`, ask: 'I am behind on water. Remind me through the rest of today.' });
  const call = (read('squad.overdueCalls', undefined as never, at) ?? [])[0] as { name?: string; daysLate: number } | undefined;
  if (call?.name) out.push({ id: 'call', area: 'squad', en: `${call.name} has not heard from you in a while.`, hi: `${call.name} soch raha hoga tu zinda hai ya nahi.`, ask: `I should talk to ${call.name}. Give me three things to say, from what you know about them.` });
  const sleep = read('glow.sleepAvg', 7 as never, at) as number | null;
  if (sleep !== null && sleep > 0 && sleep < 375) out.push({ id: 'sleep', area: 'glow', en: `Sleep average this week: ${Math.floor(sleep / 60)} h ${Math.round(sleep % 60)} min.`, hi: `Is hafte ki neend: ${Math.floor(sleep / 60)} h ${Math.round(sleep % 60)} min. Kam hai.`, ask: 'My sleep is short this week. What in my evenings is causing it?' });
  const run = read('habits.mainStreak', undefined as never, at) ?? 0;
  if (run >= 3) out.push({ id: 'streak', area: 'habits', en: `${run} days lit in a row. Keep it.`, hi: `${run} din se flame jal rahi hai. Bujhne mat dena.`, ask: 'What is the biggest risk to my streak this week?' });
  return out.filter((i) => !hide.includes(i.area));
}
