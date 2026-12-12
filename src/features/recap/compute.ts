import { duration, litres } from '@/lib/format';
import { addDays, parseDay, weekday, type Day } from '@/lib/time';
import { titleOf, rangeText, monthName, type Period, type Window } from './windows';

/** What the recap is built from. A field is null (or left out) when its owner has nothing for the period. */
export type PeriodStats = {
  period: Period;
  startDay: Window['startDay'];
  endDay: Window['endDay'];
  /** Days in the window. */
  days: number;
  habitExpected: number;
  habitDone: number;
  /** Days with at least one habit tick, page, or session. */
  activeDays: number;
  /** Per-habit misses, worst first. */
  habitMisses: { id?: string; name: string; missed: number; expected: number }[];
  gymSessions: number | null;
  pagesRead: number | null;
  journalPages: number | null;
  /** Days every habit that mattered was done. */
  litDays?: number | null;
  /** Days with at least one habit tick. */
  showedUp?: number | null;
  mainStreak?: number | null;
  /** The best `litDays` of the last 3 weekly recaps. Null when there are none. */
  prevBestLit?: number | null;
  /** The longest streak before this window, for "Best streak yet." */
  bestStreakBefore?: number | null;
  booksDone?: number | null;
  /** Nights the user entered or Health Connect gave. Fewer than 3 is no data. */
  sleep?: { avgMin: number; nights: number; worst: { day: Day; min: number } | null; prevAvgMin: number | null } | null;
  waterAvgMl?: number | null;
  waterGoalMl?: number | null;
  waterMode?: 'Bottle' | 'Glass';
  eatOut?: number | null;
  prevEatOut?: number | null;
  /** People who are late for a call. `late` is days overdue. `every` is null when no gap is set. */
  calls?: { name: string; late: number; every: number | null }[];
  missedDoses?: { med: string; n: number; style: 'Alarm' | 'Notification' }[];
  expiring?: { name: string; daysLeft: number; date: Day }[];
  /** Pages of mood Low in the window. */
  lowDays?: number | null;
  /** Minute of the day the recap is delivered. */
  deliveredMin?: number | null;
  /** The book being read, for the Focus filler. */
  book?: { title: string; page: number; pages: number } | null;
};

export type Line = { key: string; t: string; s: string };
export type Tile = { n: string; t: string };
export type Computed = {
  kind: 'full' | 'thin';
  title: string;
  range: string;
  big: string;
  sub: string;
  tiles: Tile[];
  /** What went right, up to 3 lines. Older stored recaps have none. */
  wins?: Line[];
  care: Line[];
  focus: Line[];
  ping: { title: string; body: string };
};

/** A take-care line with the focus line that answers it. Exported for tests. */
export type Candidate = { id: string; order: number; score: number; care: Line; focus: Line };

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayName = (d: Day) => WEEKDAYS[weekday(d)]!;
const dayMonth = (d: Day) => { const p = parseDay(d); return `${p.d} ${monthName(p.m)}`; };
const pct = (s: PeriodStats): number | null => (s.habitExpected > 0 ? Math.round((s.habitDone / s.habitExpected) * 100) : null);
const thinLimit = (p: Period) => (p === 'Week' ? 3 : 8);
const MILESTONES = [7, 14, 30, 50, 100, 365];
/** "Asha Kumar" is "Asha", unless two people share a first name: then "Asha K.". */
function firstNames(names: readonly string[]): string[] {
  const first = (n: string) => n.trim().split(/\s+/)[0] ?? '';
  return names.map((n) => {
    const f = first(n);
    const parts = n.trim().split(/\s+/);
    const clash = names.filter((o) => first(o) === f).length > 1;
    return clash && parts.length > 1 ? `${f} ${parts[parts.length - 1]![0]}.` : f;
  });
}

/** Every take-care line that passes its trigger and scores 20 or more, best first. Ties keep the fixed order C1, C6, C5, C4, C2, C3, C7, C9. */
export function candidates(s: PeriodStats): Candidate[] {
  const week = s.period === 'Week';
  const unit = week ? 'week' : 'month';
  const out: Candidate[] = [];
  const add = (c: Candidate) => { if (c.score >= 20) out.push(c); };

  // C1 Habit slipped.
  for (const h of s.habitMisses) {
    if (h.expected < (week ? 4 : 12) || h.missed / h.expected < 0.3) continue;
    const done = h.expected - h.missed;
    add({ id: 'C1', order: 0, score: Math.min(100, (h.missed / h.expected) * 100), care: { key: `habit:${h.id ?? h.name}`, t: `${h.name} slipped`, s: `Missed ${h.missed} of ${h.expected} days` },
      focus: { key: `habit:${h.id ?? h.name}`, t: `Show up for ${h.name}`, s: `You did ${done} of ${h.expected}. Aim for ${Math.min(h.expected, done + 2)}` } });
  }
  // C6 Expiring.
  for (const e of s.expiring ?? []) {
    if (e.daysLeft > 30) continue;
    const gone = e.daysLeft < 0;
    add({ id: 'C6', order: 1, score: gone ? 100 : 100 - e.daysLeft * 2,
      care: { key: `expiry:${e.name}`, t: gone ? `${e.name} expired` : `${e.name} ends soon`, s: gone ? `Expired ${plural(-e.daysLeft, 'day')} ago` : `Expires ${dayMonth(e.date)}` },
      focus: { key: `expiry:${e.name}`, t: `Renew ${e.name}`, s: gone ? 'Already expired' : `${e.daysLeft} days left` } });
  }
  // C5 Missed doses. Never suggests taking the dose (D30): it fixes the reminder.
  for (const m of s.missedDoses ?? []) {
    if (m.n < 2) continue;
    add({ id: 'C5', order: 2, score: Math.min(100, m.n * 20),
      care: { key: `med:${m.med}`, t: `${m.med} missed ${m.n} times`, s: m.style === 'Alarm' ? 'Move the reminder to a better time' : 'Make it a full alarm' },
      focus: { key: `med:${m.med}`, t: `Fix the ${m.med} reminder`, s: 'Pick a time you are always awake' } });
  }
  // C4 Call overdue.
  const calls = s.calls ?? [];
  const names = firstNames(calls.map((c) => c.name));
  calls.forEach((c, i) => {
    if (c.every === null ? c.late < 21 : c.late < 7) return;
    const first = names[i]!;
    add({ id: 'C4', order: 3, score: Math.min(100, (c.late / (c.every ?? 14)) * 50),
      care: { key: `person:${first}`, t: `${first} is waiting`, s: `No call in ${plural(c.late, 'day')}` },
      focus: { key: `call:${first}`, t: week ? `Call ${first} by ${dayName(addDays(s.endDay, 3))}` : `Call ${first} every week`, s: 'Takes 10 minutes' } });
  });
  // C2 Sleep dipped.
  const sl = s.sleep;
  if (sl && sl.nights >= 3) {
    if (week) {
      const dip = sl.worst && sl.worst.min < 360;
      const fell = sl.prevAvgMin !== null && sl.prevAvgMin - sl.avgMin >= 30;
      if ((dip || fell) && sl.worst) {
        add({ id: 'C2', order: 4, score: Math.min(100, (420 - sl.worst.min) / 1.2),
          care: { key: 'sleep', t: `Sleep dipped ${dayName(sl.worst.day)}`, s: `${duration(sl.worst.min)} on ${dayName(sl.worst.day)}` },
          focus: { key: 'sleep', t: 'Lights out 30 min earlier', s: 'Phone charges outside the room' } });
      }
    } else if (sl.prevAvgMin !== null && sl.prevAvgMin - sl.avgMin >= 30) {
      const delta = sl.prevAvgMin - sl.avgMin;
      add({ id: 'C2', order: 4, score: Math.min(100, delta / 1.2),
        care: { key: 'sleep', t: `Sleep dropped ${duration(delta)}`, s: `Average ${duration(sl.avgMin)} a night` },
        focus: { key: 'sleep', t: 'Lights out 30 min earlier', s: 'Phone charges outside the room' } });
    }
  }
  // C3 Ate out more.
  if (s.eatOut != null && s.prevEatOut != null && s.eatOut >= 3 && s.eatOut > s.prevEatOut) {
    const dinners = Math.max(1, Math.round(s.eatOut / 2));
    add({ id: 'C3', order: 5, score: Math.min(100, (s.eatOut - s.prevEatOut) * 25),
      care: { key: 'food', t: `Ate out ${s.eatOut} times`, s: `Up from ${s.prevEatOut} last ${unit}` },
      focus: { key: 'food', t: `Cook ${dinners} ${dinners === 1 ? 'dinner' : 'dinners'} at home`, s: (s.deliveredMin ?? 0) >= 16 * 60 ? 'Plan them tonight' : 'Plan them today' } });
  }
  // C7 Water low.
  if (s.waterAvgMl != null && s.waterGoalMl && s.waterAvgMl / s.waterGoalMl < 0.7) {
    add({ id: 'C7', order: 6, score: (1 - s.waterAvgMl / s.waterGoalMl) * 100,
      care: { key: 'water', t: 'Water ran low', s: `${litres(s.waterAvgMl)} a day against ${litres(s.waterGoalMl)}` },
      focus: { key: 'water', t: s.waterMode === 'Bottle' ? 'Finish a bottle by lunch' : 'A glass with every meal', s: 'Water is on your Glow tab' } });
  }
  // C9 Rough pages.
  if (s.lowDays != null && s.lowDays >= (week ? 3 : 8)) {
    add({ id: 'C9', order: 8, score: s.lowDays * 15,
      care: { key: 'mood', t: 'Rough patch in your pages', s: `${plural(s.lowDays, 'low day')}. Talk to someone you trust` },
      focus: { key: 'mood', t: 'Write one line a day', s: 'Journal takes a minute' } });
  }
  return out.sort((a, b) => b.score - a.score || a.order - b.order);
}

/** The sub pieces in order: streak, best streak, gym, books, pages. */
function subPieces(s: PeriodStats): string[] {
  const out: string[] = [];
  if ((s.mainStreak ?? 0) >= 2) out.push(`${s.mainStreak} day streak.`);
  if (s.period === 'Month' && s.mainStreak != null && s.mainStreak >= 2 && s.bestStreakBefore != null && s.mainStreak >= s.bestStreakBefore) out.push('Best streak yet.');
  if ((s.gymSessions ?? 0) > 0) out.push(`Gym ${s.gymSessions} ${s.gymSessions === 1 ? 'time' : 'times'}.`);
  if ((s.booksDone ?? 0) > 0) out.push(`${plural(s.booksDone!, 'book')} done.`);
  if ((s.pagesRead ?? 0) >= 20) out.push(`${new Intl.NumberFormat().format(s.pagesRead!)} pages read.`);
  return out;
}

/** Up to 3 things that went right, in a fixed order. Never invents: each line needs its number. */
export function winsOf(s: PeriodStats, rate: number | null): Line[] {
  const out: Line[] = [];
  const unit = s.period === 'Week' ? 'week' : 'month';
  if (rate !== null && rate >= 70) out.push({ key: 'win:habits', t: `${rate}% of habits done`, s: `${s.habitDone} of ${s.habitExpected} ticks this ${unit}` });
  if ((s.gymSessions ?? 0) > 0) out.push({ key: 'win:gym', t: `Gym ${s.gymSessions} ${s.gymSessions === 1 ? 'time' : 'times'}`, s: 'Showing up counts' });
  if ((s.pagesRead ?? 0) >= 20) out.push({ key: 'win:pages', t: `${new Intl.NumberFormat().format(s.pagesRead!)} pages read`, s: s.book ? s.book.title : 'Your shelf is growing' });
  if ((s.booksDone ?? 0) > 0) out.push({ key: 'win:books', t: `${plural(s.booksDone!, 'book')} finished`, s: 'On the shelf now' });
  if ((s.journalPages ?? 0) >= 3) out.push({ key: 'win:journal', t: `${plural(s.journalPages!, 'journal page')}`, s: 'Future you says thanks' });
  const sl = s.sleep && s.sleep.nights >= 3 ? s.sleep : null;
  if (sl && sl.avgMin >= 420) out.push({ key: 'win:sleep', t: 'Slept well', s: `Average ${duration(sl.avgMin)} a night` });
  if (s.waterAvgMl != null && s.waterGoalMl && s.waterAvgMl / s.waterGoalMl >= 0.9) out.push({ key: 'win:water', t: 'Water on point', s: `${litres(s.waterAvgMl)} a day` });
  return out.slice(0, 3);
}

function tilesOf(s: PeriodStats, rate: number | null): Tile[] {
  const t: Tile[] = [];
  if (rate !== null) t.push({ n: `${rate}%`, t: 'habits' });
  const sl = s.sleep && s.sleep.nights >= 3 ? s.sleep : null;
  if (s.period === 'Week') {
    if (sl) t.push({ n: duration(sl.avgMin), t: 'sleep' });
    if (s.waterAvgMl != null) t.push({ n: litres(s.waterAvgMl), t: 'water' });
    if (s.gymSessions != null && s.gymSessions > 0) t.push({ n: String(s.gymSessions), t: 'gym days' });
  } else {
    if (sl && sl.prevAvgMin !== null) {
      const d = sl.avgMin - sl.prevAvgMin;
      t.push({ n: `${d >= 0 ? '+' : '-'}${duration(Math.abs(d))}`, t: 'sleep vs last month' });
    }
    if ((s.booksDone ?? 0) > 0) t.push({ n: String(s.booksDone), t: 'books' });
    if (s.gymSessions != null && s.gymSessions > 0) t.push({ n: String(s.gymSessions), t: 'gym days' });
  }
  return t.slice(0, 3);
}

export function compute(s: PeriodStats): Computed {
  const w: Window = { period: s.period, startDay: s.startDay, endDay: s.endDay };
  const rate = pct(s);
  const thin = s.activeDays < thinLimit(s.period);
  const week = s.period === 'Week';
  const title = titleOf(w);
  const range = rangeText(w);
  const pingTitle = week ? 'Your week just dropped' : 'Your month just dropped';

  if (thin) {
    return {
      kind: 'thin', title, range,
      big: week ? 'Quiet week' : 'Quiet month',
      sub: week ? 'Not much logged. Tick a few habits and next week fills in.' : 'Not much logged. Use lokin a bit each day and the wrap fills in.',
      tiles: [], care: [], focus: [],
      ping: { title: week ? 'Your week was quiet' : 'Your month was quiet', body: 'Tick a few habits and the next one fills in.' },
    };
  }

  const best = (s.prevBestLit ?? null) !== null && (s.litDays ?? 0) > s.prevBestLit!;
  const big = week
    ? rate === null ? 'Here is your week.'
      : rate >= 85 ? (best ? 'Best week this month.' : 'Locked in this week.')
      : rate >= 60 ? 'Solid week. Room to push.'
      : rate >= 30 ? 'Rough week. It happens.'
      : 'Low week. Fresh start Monday.'
    : (s.showedUp ?? 0) > 0 ? `You showed up ${s.showedUp} of ${s.days} days.` : 'Here is your month.';
  const pieces = subPieces(s);
  const lit = `${s.litDays ?? s.activeDays} of ${s.days} days lit.`;
  const sub = pieces.length ? pieces.slice(0, 2).join(' ') : lit;

  const cands = candidates(s).slice(0, 3);
  const care: Line[] = cands.length ? cands.map((c) => c.care) : [{ key: 'nothing', t: 'Nothing is on fire', s: 'Keep the same energy' }];
  const focus: Line[] = cands.map((c) => c.focus);
  const fillers: Line[] = [];
  if ((s.mainStreak ?? 0) >= 1) {
    const next = MILESTONES.find((m) => m > s.mainStreak!);
    if (next) fillers.push({ key: 'streak', t: `Streak to ${next}`, s: `${plural(next - s.mainStreak!, 'day')} to go` });
  }
  if (s.book) fillers.push({ key: 'book', t: `Finish ${s.book.title}`, s: `Page ${s.book.page} of ${s.book.pages}` });
  for (const f of fillers) if (focus.length < 3) focus.push(f);
  if (!focus.length) focus.push({ key: 'tiny', t: 'Pick one tiny win', s: 'Anything counts' });

  const tail = 'See what to fix and what to focus on.';
  let body = `${big} ${pieces[0] ?? ''} ${tail}`.replace(/\s+/g, ' ');
  if (body.length >= 120) body = `${big} ${tail}`;
  return { kind: 'full', title, range, big, sub, tiles: tilesOf(s, rate), wins: winsOf(s, rate), care, focus: focus.slice(0, 3), ping: { title: pingTitle, body: body.slice(0, 119) } };
}
