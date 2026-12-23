/**
 * The pings with feelings that no other feature owns: nothing ticked by the evening, a streak that
 * ends tonight, and the golden hour. Three rules hold for all of them:
 * - at most 2 a day (the streak first, then the golden hour, then the evening one),
 * - they only exist while the thing is not done, because the planner runs again on every tick,
 * - quiet hours are the engine's job: these are `respect` pings, so none rings inside them.
 */
import { dayInfo, mainStreak } from '@/features/habits/streak';
import { endOf } from '@/features/habits/span';
import type { HabitsData, Modes } from '@/features/habits/types';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { formatTime } from '@/lib/format';
import { listStats, stat } from '@/lib/stats';
import { addDays, atMin, dayKey, type Day, type Min, type Ms } from '@/lib/time';

import { nothingTicked, toneOf } from './read';
import { eveningLine, goldenHour, riskLine } from './tone';

/** The evening ping rings here. After it, the flame shivers. */
export const EVENING_MIN: Min = 18 * 60;
/** The streak warning rings here. */
export const RISK_MIN: Min = 20 * 60 + 30;
/** Extra emotional pings in one day. */
export const DAILY_CAP = 2;
/** The streak must be at least this long to be worth a warning. */
export const RISK_FROM = 2;

type Pick = { pri: number; day: Day; req: PingRequest };

/** The golden hour of `day` from the Spark stat, when it exists. Any shape problem reads as none. */
export function goldenOn(day: Day): { from: Min; to: Min } | null {
  try {
    if (!(listStats() as string[]).includes('spark.goldenHour')) return null;
    const read = stat as unknown as (id: string, arg: undefined, at: Ms) => unknown;
    // Noon of that day: the stat is the same for the whole day.
    const v = read('spark.goldenHour', undefined, atMin(day, 12 * 60)) as Record<string, unknown> | null;
    if (!v || typeof v !== 'object') return null;
    if (typeof v.day === 'string' && v.day !== day) return null;
    const num = (...k: string[]) => k.map((x) => v[x]).find((x): x is number => typeof x === 'number' && Number.isFinite(x));
    const from = num('startMin', 'from', 'start');
    const to = num('endMin', 'to', 'end');
    return from === undefined || to === undefined || to <= from ? null : { from: from as Min, to: to as Min };
  } catch {
    return null;
  }
}

const timeText = (m: Min): string => formatTime(m).replace(':00 ', ' ');

/**
 * Today's evening, streak and golden pings, and tomorrow's golden one. `golden` reads the hour of a
 * day; tests pass their own.
 */
export function planExtras(snap: Snap, at: Ms, golden: (day: Day) => { from: Min; to: Min } | null = goldenOn): PingRequest[] {
  const data = snap.habits as HabitsData | undefined;
  if (!data) return [];
  const modes = (snap.today as { modeDays?: Modes } | undefined)?.modeDays ?? {};
  const tone = toneOf(snap);
  const today = dayKey(at);
  const info = dayInfo(data, today, modes);
  const open = info.state === 'open';
  const blank = nothingTicked(snap, at);
  const firstOpen = data.habits
    .filter((h) => info.planned.includes(h.id) && !info.optional.includes(h.id) && !info.done.includes(h.id))
    .sort((a, b) => a.time - b.time || endOf(a) - endOf(b))[0]?.name ?? null;
  const picks: Pick[] = [];
  const base = { kind: 'habit' as const, to: 'Streak' };

  const run = mainStreak(data, modes, today).n;
  if (open && run >= RISK_FROM) {
    const when = atMin(today, RISK_MIN);
    if (when > at) {
      const t = riskLine(tone, { n: run, stop: firstOpen, savage: blank });
      picks.push({ pri: 1, day: today, req: { ...base, key: `habit:risk:${today}`, ownerId: 'risk', when: { type: 'once', at: when }, title: t.title, body: t.body } });
    }
  }

  for (const day of [today, addDays(today, 1)]) {
    const g = golden(day);
    const when = g ? atMin(day, g.from) : 0;
    if (g && when > at) {
      const t = goldenHour(tone, { endText: timeText(g.to) });
      picks.push({ pri: 2, day, req: { ...base, key: `habit:golden:${day}`, ownerId: 'golden', when: { type: 'once', at: when }, title: t.title, body: t.body, to: 'Main' } });
    }
  }

  if (open && blank) {
    const when = atMin(today, EVENING_MIN);
    if (when > at) {
      const t = eveningLine(tone, { stop: firstOpen, savage: true });
      picks.push({ pri: 3, day: today, req: { ...base, key: `habit:evening:${today}`, ownerId: 'evening', when: { type: 'once', at: when }, title: t.title, body: t.body } });
    }
  }

  // At most DAILY_CAP a day: the streak first, then the golden hour, then the evening one.
  const kept: PingRequest[] = [];
  for (const day of [today, addDays(today, 1)]) {
    kept.push(...picks.filter((p) => p.day === day).sort((a, b) => a.pri - b.pri).slice(0, DAILY_CAP).map((p) => p.req));
  }
  return kept;
}

registerPlanner('nudges-extra', ['habits', 'today', 'nudges', 'spark'], planExtras);
