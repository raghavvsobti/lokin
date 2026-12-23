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
  /** Average steps a day from Health Connect. Fewer than 3 days is null. */
  steps?: { avg: number; days: number; prevAvg: number | null } | null;
  /** Daily check-in answers. Null when none were answered. `prevJunk` is the window before, null when it has none. */
  meals?: { healthy: number; okay: number; junk: number; skipped: number; drinkNights: number; lastParty: Day | null; prevJunk: number | null } | null;
  /** The window before, for the "versus last week" rows. A null field has no data there. */
  prev?: { habitRate: number | null; gym: number | null; pages: number | null; journal: number | null; waterAvgMl: number | null };
  /** The window has not ended yet (a preview). Counts are not compared with a finished window. */
  partial?: boolean;
};

export type Line = { key: string; t: string; s: string };
export type Tile = { n: string; t: string };
/** One number and how it moved. `tone` says whether the move is good, bad or neither. */
export type Move = { key: string; t: string; n: string; s: string; tone: 'good' | 'bad' | 'flat' };
/** The one thing to do now: a button label and the screen it opens. */
export type Action = { label: string; to: string };
export type Computed = {
  kind: 'full' | 'thin';
  title: string;
  range: string;
  big: string;
  sub: string;
  tiles: Tile[];
  /** What went right, up to 3 lines. Older stored recaps have none. */
  wins?: Line[];
  /** Versus the window before. Older stored recaps have none. */
  moves?: Move[];
  care: Line[];
  focus: Line[];
  /** The suggested action. Older stored recaps have none. */
  action?: Action | null;
  ping: { title: string; body: string };
};

/** A take-care line with the focus line that answers it. Exported for tests. */
export type Candidate = { id: string; order: number; score: number; care: Line; focus: Line; act: Action };

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayName = (d: Day) => WEEKDAYS[weekday(d)]!;
const dayMonth = (d: Day) => { const p = parseDay(d); return `${p.d} ${monthName(p.m)}`; };
const pct = (s: PeriodStats): number | null => (s.habitExpected > 0 ? Math.round((s.habitDone / s.habitExpected) * 100) : null);
const thinLimit = (p: Period) => (p === 'Week' ? 3 : 8);
const grouped = (n: number) => new Intl.NumberFormat('en-US').format(n);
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
    add({ id: 'C1', order: 0, score: Math.min(100, (h.missed / h.expected) * 100), act: { label: 'Open your habits', to: 'Streak' }, care: { key: `habit:${h.id ?? h.name}`, t: `${h.name} slipped`, s: `Missed ${h.missed} of ${h.expected} days` },
      focus: { key: `habit:${h.id ?? h.name}`, t: `Show up for ${h.name}`, s: `You did ${done} of ${h.expected}. Aim for ${Math.min(h.expected, done + 2)}` } });
  }
  // C6 Expiring.
  for (const e of s.expiring ?? []) {
    if (e.daysLeft > 30) continue;
    const gone = e.daysLeft < 0;
    add({ id: 'C6', order: 1, score: gone ? 100 : 100 - e.daysLeft * 2, act: { label: 'Open Medicine', to: 'Medicine' },
      care: { key: `expiry:${e.name}`, t: gone ? `${e.name} expired` : `${e.name} ends soon`, s: gone ? `Expired ${plural(-e.daysLeft, 'day')} ago` : `Expires ${dayMonth(e.date)}` },
      focus: { key: `expiry:${e.name}`, t: `Renew ${e.name}`, s: gone ? 'Already expired' : `${e.daysLeft} days left` } });
  }
  // C5 Missed doses. Never suggests taking the dose (D30): it fixes the reminder.
  for (const m of s.missedDoses ?? []) {
    if (m.n < 2) continue;
    add({ id: 'C5', order: 2, score: Math.min(100, m.n * 20), act: { label: 'Open Medicine', to: 'Medicine' },
      care: { key: `med:${m.med}`, t: `${m.med} missed ${m.n} times`, s: m.style === 'Alarm' ? 'Move the reminder to a better time' : 'Make it a full alarm' },
      focus: { key: `med:${m.med}`, t: `Fix the ${m.med} reminder`, s: 'Pick a time you are always awake' } });
  }
  // C4 Call overdue.
  const calls = s.calls ?? [];
  const names = firstNames(calls.map((c) => c.name));
  calls.forEach((c, i) => {
    if (c.every === null ? c.late < 21 : c.late < 7) return;
    const first = names[i]!;
    add({ id: 'C4', order: 3, score: Math.min(100, (c.late / (c.every ?? 14)) * 50), act: { label: 'See who is waiting', to: 'People' },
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
        add({ id: 'C2', order: 4, score: Math.min(100, (420 - sl.worst.min) / 1.2), act: { label: 'Log tonight\'s sleep', to: 'Body' },
          care: { key: 'sleep', t: `Sleep dipped ${dayName(sl.worst.day)}`, s: `${duration(sl.worst.min)} on ${dayName(sl.worst.day)}` },
          focus: { key: 'sleep', t: 'Lights out 30 min earlier', s: 'Phone charges outside the room' } });
      }
    } else if (sl.prevAvgMin !== null && sl.prevAvgMin - sl.avgMin >= 30) {
      const delta = sl.prevAvgMin - sl.avgMin;
      add({ id: 'C2', order: 4, score: Math.min(100, delta / 1.2), act: { label: 'Log tonight\'s sleep', to: 'Body' },
        care: { key: 'sleep', t: `Sleep dropped ${duration(delta)}`, s: `Average ${duration(sl.avgMin)} a night` },
        focus: { key: 'sleep', t: 'Lights out 30 min earlier', s: 'Phone charges outside the room' } });
    }
  }
  // C3 Ate out more.
  if (s.eatOut != null && s.prevEatOut != null && s.eatOut >= 3 && s.eatOut > s.prevEatOut) {
    const dinners = Math.max(1, Math.round(s.eatOut / 2));
    add({ id: 'C3', order: 5, score: Math.min(100, (s.eatOut - s.prevEatOut) * 25), act: { label: 'Log today\'s meals', to: 'CheckIn' },
      care: { key: 'food', t: `Ate out ${s.eatOut} times`, s: `Up from ${s.prevEatOut} last ${unit}` },
      focus: { key: 'food', t: `Cook ${dinners} ${dinners === 1 ? 'dinner' : 'dinners'} at home`, s: (s.deliveredMin ?? 0) >= 16 * 60 ? 'Plan them tonight' : 'Plan them today' } });
  }
  // C7 Water low.
  if (s.waterAvgMl != null && s.waterGoalMl && s.waterAvgMl / s.waterGoalMl < 0.7) {
    add({ id: 'C7', order: 6, score: (1 - s.waterAvgMl / s.waterGoalMl) * 100, act: { label: 'Log a drink', to: 'Water' },
      care: { key: 'water', t: 'Water ran low', s: `${litres(s.waterAvgMl)} a day against ${litres(s.waterGoalMl)}` },
      focus: { key: 'water', t: s.waterMode === 'Bottle' ? 'Finish a bottle by lunch' : 'A glass with every meal', s: 'Water is on your Glow tab' } });
  }
  // C9 Rough pages.
  if (s.lowDays != null && s.lowDays >= (week ? 3 : 8)) {
    add({ id: 'C9', order: 8, score: s.lowDays * 15, act: { label: 'Write today\'s page', to: 'Journal' },
      care: { key: 'mood', t: 'Rough patch in your pages', s: `${plural(s.lowDays, 'low day')}. Talk to someone you trust` },
      focus: { key: 'mood', t: 'Write one line a day', s: 'Journal takes a minute' } });
  }
  // C10 Junk meals, from the daily check-in. Needs 6 answered meals so two bad days do not make a headline.
  const m = s.meals;
  const logged = m ? m.healthy + m.okay + m.junk : 0;
  if (m && logged >= 6 && m.junk >= 3 && m.junk / logged >= 0.3) {
    const trend = s.partial || m.prevJunk === null ? `${m.healthy} were healthy` : m.junk > m.prevJunk ? `Up from ${m.prevJunk} last ${unit}` : m.junk < m.prevJunk ? `Down from ${m.prevJunk} last ${unit}` : `Same as last ${unit}`;
    add({ id: 'C10', order: 9, score: Math.min(100, (m.junk / logged) * 100), act: { label: 'Log today\'s meals', to: 'CheckIn' },
      care: { key: 'junk', t: `Junk ${m.junk} of ${logged} meals`, s: trend },
      focus: { key: 'junk', t: 'Swap two junk meals', s: 'Plan the easy healthy one first' } });
  }
  // C11 Drinks, from the daily check-in.
  if (m && m.drinkNights >= (week ? 3 : 8)) {
    add({ id: 'C11', order: 10, score: Math.min(100, m.drinkNights * 20), act: { label: 'Open the check-in', to: 'CheckIn' },
      care: { key: 'drinks', t: `Drinks on ${m.drinkNights} nights`, s: m.lastParty ? `Last party ${dayName(m.lastParty)}` : 'Sleep and water pay for it' },
      focus: { key: 'drinks', t: week ? 'Make two nights dry' : 'Make a dry week', s: 'Pick the nights now' } });
  }
  // C12 Steps from Health Connect. Needs 3 days with a count.
  if (s.steps && s.steps.days >= 3 && s.steps.avg < 4000) {
    add({ id: 'C12', order: 11, score: Math.min(100, (1 - s.steps.avg / 6000) * 100), act: { label: 'Open Body', to: 'Body' },
      care: { key: 'steps', t: 'Low on steps', s: `${grouped(s.steps.avg)} a day on average` },
      focus: { key: 'steps', t: 'A 20 minute walk after lunch', s: 'Health Connect counts it for you' } });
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
  const m = s.meals;
  const logged = m ? m.healthy + m.okay + m.junk : 0;
  if (m && m.healthy >= 8 && m.healthy / logged >= 0.5) out.push({ key: 'win:food', t: `${plural(m.healthy, 'healthy meal')}`, s: `Out of the ${logged} you logged` });
  if (s.steps && s.steps.days >= 3 && s.steps.avg >= 7000) out.push({ key: 'win:steps', t: `${grouped(s.steps.avg)} steps a day`, s: s.steps.prevAvg !== null && s.steps.avg > s.steps.prevAvg ? `Up from ${grouped(s.steps.prevAvg)}` : 'Your feet are doing the work' });
  const sl = s.sleep && s.sleep.nights >= 3 ? s.sleep : null;
  if (sl && sl.avgMin >= 420) out.push({ key: 'win:sleep', t: 'Slept well', s: `Average ${duration(sl.avgMin)} a night` });
  if (s.waterAvgMl != null && s.waterGoalMl && s.waterAvgMl / s.waterGoalMl >= 0.9) out.push({ key: 'win:water', t: 'Water on point', s: `${litres(s.waterAvgMl)} a day` });
  if ((s.pagesRead ?? 0) >= 20) out.push({ key: 'win:pages', t: `${new Intl.NumberFormat().format(s.pagesRead!)} pages read`, s: s.book ? s.book.title : 'Your shelf is growing' });
  if ((s.booksDone ?? 0) > 0) out.push({ key: 'win:books', t: `${plural(s.booksDone!, 'book')} finished`, s: 'On the shelf now' });
  if ((s.journalPages ?? 0) >= 3) out.push({ key: 'win:journal', t: `${plural(s.journalPages!, 'journal page')}`, s: 'Future you says thanks' });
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

/** The few numbers that matter, each with how it moved against the window before. */
export function movesOf(s: PeriodStats, rate: number | null): Move[] {
  const last = s.period === 'Week' ? 'last week' : 'last month';
  const p = s.prev;
  const row = (key: string, t: string, n: string, delta: number | null, fmt: (abs: number) => string, quiet: number, higherIsBetter: boolean): Move => {
    if (delta === null) return { key, t, n, s: `Nothing from ${last} to compare`, tone: 'flat' };
    if (Math.abs(delta) < quiet) return { key, t, n, s: `Same as ${last}`, tone: 'flat' };
    return { key, t, n, s: `${delta > 0 ? 'Up' : 'Down'} ${fmt(Math.abs(delta))} on ${last}`, tone: delta > 0 === higherIsBetter ? 'good' : 'bad' };
  };
  const diff = (now: number | null | undefined, before: number | null | undefined) => (now == null || before == null ? null : now - before);
  const out: Move[] = [];
  if (rate !== null) out.push(row('habits', 'Habits', `${rate}%`, diff(rate, p?.habitRate), (n) => plural(n, 'point'), 1, true));
  const sl = s.sleep && s.sleep.nights >= 3 ? s.sleep : null;
  if (sl) out.push(row('sleep', 'Sleep', duration(sl.avgMin), diff(sl.avgMin, sl.prevAvgMin), (n) => duration(n), 5, true));
  if (s.steps && s.steps.days >= 3) out.push(row('steps', 'Steps', `${grouped(s.steps.avg)} a day`, diff(s.steps.avg, s.steps.prevAvg), grouped, 250, true));
  if (s.waterAvgMl != null) out.push(row('water', 'Water', `${litres(s.waterAvgMl)} a day`, diff(s.waterAvgMl, p?.waterAvgMl), (n) => litres(n), 100, true));
  if (!s.partial && s.gymSessions != null && (s.gymSessions > 0 || (p?.gym ?? 0) > 0)) out.push(row('gym', 'Gym', plural(s.gymSessions, 'day'), diff(s.gymSessions, p?.gym), (n) => plural(n, 'day'), 1, true));
  return out.slice(0, 5);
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
      sub: week ? 'Not much logged. Tick a few habits and next week fills in.' : 'Not much logged. Use Betterish a bit each day and the wrap fills in.',
      tiles: [], care: [], focus: [], moves: [], action: { label: 'Tick a habit', to: 'Streak' },
      ping: { title: week ? 'Your week was quiet' : 'Your month was quiet', body: 'Tick a few habits and the next one fills in.' },
    };
  }

  const best = (s.prevBestLit ?? null) !== null && (s.litDays ?? 0) > s.prevBestLit!;
  const big = week
    ? rate === null ? 'Here is your week.'
      : rate >= 85 ? (best ? 'Best week this month.' : 'Blazing this week.')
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
  const action: Action | null = cands[0]?.act
    ?? ((s.mainStreak ?? 0) >= 1 ? { label: 'Tick today\'s habits', to: 'Streak' } : s.book ? { label: 'Open your book', to: 'Reading' } : null);
  return { kind: 'full', title, range, big, sub, tiles: tilesOf(s, rate), moves: movesOf(s, rate), wins: winsOf(s, rate), care, focus: focus.slice(0, 3), action, ping: { title: pingTitle, body: body.slice(0, 119) } };
}
