/**
 * "One thing": one small thing to do right now, picked from what is open
 * today. Pure, so the order is tested. Most urgent first: medicine, habits
 * whose time has passed, water when behind, overdue calls, later habits, tasks.
 */
export type OneThing = {
  kind: 'medicine' | 'habit' | 'water' | 'call' | 'task';
  title: string;
  why: string;
  /** Button label. A habit is ticked in place; the rest open their screen. */
  action: string;
  to?: 'Medicine' | 'Water' | 'Squad' | 'Todo';
  id?: string;
};

export type DayFacts = {
  /** Minutes since midnight. */
  nowMin: number;
  /** Today's habits that are not done, in time order. */
  habits: { id: string; name: string; time: number }[];
  waterMl: number | null;
  goalMl: number | null;
  dosesLeft: number;
  /** Names of people whose call is overdue. */
  overdueCalls: string[];
  openTasks: number;
};

/** Waking hours water is spread across: 8 am to 10 pm. */
const DAY_START = 8 * 60;
const DAY_END = 22 * 60;

function behindOnWater(f: DayFacts): boolean {
  if (f.waterMl === null || !f.goalMl) return false;
  const part = Math.min(1, Math.max(0, (f.nowMin - DAY_START) / (DAY_END - DAY_START)));
  return f.waterMl < f.goalMl * part - 250;
}

export function candidates(f: DayFacts): OneThing[] {
  const out: OneThing[] = [];
  if (f.dosesLeft > 0) out.push({ kind: 'medicine', title: 'Take your medicine', why: f.dosesLeft === 1 ? '1 dose left today.' : `${f.dosesLeft} doses left today.`, action: 'Open medicine', to: 'Medicine' });
  const habit = (h: DayFacts['habits'][number], why: string): OneThing => ({ kind: 'habit', id: h.id, title: h.name, why, action: 'Done' });
  for (const h of f.habits) if (h.time <= f.nowMin) out.push(habit(h, 'Its time has passed. Still counts.'));
  if (behindOnWater(f)) out.push({ kind: 'water', title: 'Drink some water', why: 'You are behind for this hour.', action: 'Log water', to: 'Water' });
  for (const name of f.overdueCalls) out.push({ kind: 'call', title: `Call ${name}`, why: 'It has been a while.', action: 'Open Squad', to: 'Squad' });
  for (const h of f.habits) if (h.time > f.nowMin) out.push(habit(h, 'Get ahead of your day.'));
  if (f.openTasks > 0) out.push({ kind: 'task', title: 'Clear one task', why: f.openTasks === 1 ? '1 task is open.' : `${f.openTasks} tasks are open.`, action: 'Open tasks', to: 'Todo' });
  return out;
}

/** The pick for turn `n`: 0 is the most urgent, each Another moves down and wraps. */
export function pickOne(list: OneThing[], n: number): OneThing | null {
  return list.length ? list[n % list.length] : null;
}
