import { titleOf, rangeText, type Period, type Window } from './windows';

/** What the recap is built from. Every field is null when its owner has nothing for the period. */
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
  habitMisses: { name: string; missed: number; expected: number }[];
  gymSessions: number | null;
  pagesRead: number | null;
  journalPages: number | null;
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
  care: Line[];
  focus: Line[];
  ping: { title: string; body: string };
};

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const pct = (s: PeriodStats): number | null => (s.habitExpected > 0 ? Math.round((s.habitDone / s.habitExpected) * 100) : null);
const thinLimit = (p: Period) => (p === 'Week' ? 3 : 8);

export function compute(s: PeriodStats): Computed {
  const w: Window = { period: s.period, startDay: s.startDay, endDay: s.endDay };
  const rate = pct(s);
  const thin = s.activeDays < thinLimit(s.period);
  const unit = s.period === 'Week' ? 'week' : 'month';
  const title = titleOf(w);
  const range = rangeText(w);

  if (thin) {
    return {
      kind: 'thin', title, range,
      big: s.period === 'Week' ? 'A quiet week.' : 'A quiet month.',
      sub: `Log a little and your ${unit} fills in.`, tiles: [],
      care: [{ key: 'nothing', t: 'Nothing is on fire', s: 'There is not much to look at yet' }],
      focus: [{ key: 'start', t: 'Tick one habit a day', s: 'Small and steady fills a recap' }],
      ping: { title: s.period === 'Week' ? 'Your week just dropped' : `Your ${title.split(' ')[0]} recap is ready`, body: `A quiet ${unit}. Open it for one easy next step.` },
    };
  }

  const big = rate === null ? `You showed up ${s.activeDays} of ${s.days} days.`
    : rate >= 80 ? `Strong ${unit}. ${rate}% of habits done.`
    : rate >= 50 ? `Solid ${unit}. ${rate}% of habits done.`
    : `A slower ${unit}. ${rate}% of habits done.`;
  const bits: string[] = [];
  if (s.gymSessions) bits.push(`Gym ${s.gymSessions} ${s.gymSessions === 1 ? 'time' : 'times'}.`);
  if (s.pagesRead) bits.push(`${new Intl.NumberFormat().format(s.pagesRead)} pages read.`);
  if (s.journalPages) bits.push(`${plural(s.journalPages, 'page')} written.`);
  const sub = bits.slice(0, 2).join(' ') || `Active on ${s.activeDays} of ${s.days} days.`;

  const tiles: Tile[] = [];
  if (rate !== null) tiles.push({ n: `${rate}%`, t: 'habits' });
  if (s.gymSessions !== null) tiles.push({ n: String(s.gymSessions), t: 'gym' });
  if (s.pagesRead !== null) tiles.push({ n: new Intl.NumberFormat().format(s.pagesRead), t: 'pages' });
  if (s.journalPages !== null && tiles.length < 3) tiles.push({ n: String(s.journalPages), t: 'journal' });

  const care: Line[] = [];
  for (const h of s.habitMisses) {
    if (care.length >= 3) break;
    if (h.expected > 0 && h.missed / h.expected >= 0.4) care.push({ key: `miss:${h.name}`, t: `${h.name} slipped`, s: `Missed ${h.missed} of ${h.expected} days` });
  }
  if (s.gymSessions === 0 && care.length < 3) care.push({ key: 'gym', t: 'No gym this ' + unit, s: 'One short session counts' });
  if (!care.length) care.push({ key: 'nothing', t: 'Nothing is on fire', s: 'Keep what is working' });

  const focus: Line[] = [];
  const worst = s.habitMisses[0];
  if (worst && worst.missed > 0) focus.push({ key: `habit:${worst.name}`, t: `Do ${worst.name} first`, s: 'Put it before everything else' });
  if (s.journalPages === 0) focus.push({ key: 'journal', t: 'Write one page', s: 'Three lines is enough' });
  for (const f of [
    { key: 'steady', t: 'Keep the streak going', s: 'Same time, same place' },
    { key: 'small', t: 'Pick one small win', s: 'Do it today' },
    { key: 'rest', t: 'Plan one easy day', s: 'Rest is part of it' },
  ]) if (focus.length < 3) focus.push(f);

  const body = `${big} ${sub}`.slice(0, 118);
  return { kind: 'full', title, range, big, sub, tiles: tiles.slice(0, 3), care: care.slice(0, 3), focus: focus.slice(0, 3),
    ping: { title: s.period === 'Week' ? 'Your week just dropped' : `Your ${title.split(' ')[0]} recap is ready`, body } };
}
