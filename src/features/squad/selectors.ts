import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, eachDay, type Day, type DayRange, madeNear } from '@/lib/time';
import { dayIn, daysUntil, dueIn } from './logic';
import type { Birthday, CallLog, Person, Pronoun, SquadData } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'squad.overdueCalls': { arg: void; value: OverdueCall[] };
    'squad.nextBirthday': { arg: void; value: { personId: string; inDays: number } };
    'squad.birthdaysOn': { arg: Day; value: string[] };
    'squad.tonightBirthdays': { arg: void; value: string[] };
    /** Birthdays and anniversaries inside a range, with the person to open. Calendar reads it. */
    'squad.specialDaysIn': { arg: DayRange; value: SpecialDay[] };
    /** Calls logged on each day of a range. Days with none are left out. */
    'squad.callDays': { arg: DayRange; value: Record<Day, number> };
    /** What people earn Spark for, by the day it was made: people added, a birthday or phone first filled, talking points ticked. Sample people never count. */
    'squad.sparkPeople': { arg: DayRange; value: Record<Day, { added: number; filled: number; talk: number }> };
    /** Everyone has had a call in the last 30 days. For the squad badge. */
    'squad.calledAllMonth': { arg: void; value: boolean };
    'squad.callLogs': { arg: string; value: CallLog[] };
    'squad.sharingWithMe': { arg: void; value: number };
    'squad.iAmSharing': { arg: void; value: number };
  }
}

/** A keep-in-touch call that is late. `name` is the full name, `pronoun` null when the user set none. */
export type OverdueCall = { personId: string; name: string; pronoun: Pronoun | null; daysLate: number };

export type SpecialDay = { personId: string; name: string; kind: 'birthday' | 'anniversary'; day: Day; /** Age or years, when the birth year is known. */ turns: number | null };

/** Birthdays and anniversaries of live people that fall inside `range`, sorted by day then name. */
export function specialDaysIn(s: SquadData, range: DayRange): SpecialDay[] {
  const years = [...new Set(eachDay(range).map((d) => Number(d.slice(0, 4))))];
  const out: SpecialDay[] = [];
  for (const p of live(s.people)) {
    for (const y of years) {
      if (p.birthday) {
        const day = dayIn(p.birthday, y);
        if (day >= range.from && day <= range.to) out.push({ personId: p.id, name: p.name, kind: 'birthday', day, turns: p.birthday.y ? y - p.birthday.y : null });
      }
      if (p.anniversary) {
        const day = dayIn(p.anniversary, y);
        if (day >= range.from && day <= range.to) out.push({ personId: p.id, name: p.name, kind: 'anniversary', day, turns: null });
      }
    }
  }
  return out.sort((a, b) => (a.day === b.day ? a.name.localeCompare(b.name) : a.day < b.day ? -1 : 1));
}

const withBirthday = (people: Person[]) => live(people).filter((p): p is Person & { birthday: Birthday } => !!p.birthday);

export const overdueCalls = (s: SquadData, today: Day): OverdueCall[] =>
  live(s.people)
    .map((p) => ({ p, n: dueIn(p, s.calls, p.id, today) }))
    .filter((x): x is { p: Person; n: number } => x.n != null && x.n < 0)
    .map(({ p, n }) => ({ personId: p.id, name: p.name, pronoun: p.pronoun ?? null, daysLate: -n }))
    .sort((a, b) => b.daysLate - a.daysLate || a.name.localeCompare(b.name));

export const birthdaysOn = (s: SquadData, day: Day): string[] =>
  withBirthday(s.people)
    .filter((p) => dayIn(p.birthday, Number(day.slice(0, 4))) === day)
    .map((p) => p.name.trim().split(/\s+/)[0]!)
    .sort();

registerStats([
  defineStat({ id: 'squad.overdueCalls', needs: ['squad'], fn: (s, at) => overdueCalls(s.squad, dayKey(at)) }),
  defineStat({
    id: 'squad.nextBirthday',
    needs: ['squad'],
    fn: (s, at) => {
      const today = dayKey(at);
      const all = withBirthday(s.squad.people).map((p) => ({ p, n: daysUntil(p.birthday, today) }));
      all.sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name));
      return all[0] ? { personId: all[0].p.id, inDays: all[0].n } : null;
    },
  }),
  defineStat({ id: 'squad.specialDaysIn', needs: ['squad'], fn: (s, _at, range) => specialDaysIn(s.squad, range) }),
  defineStat({ id: 'squad.birthdaysOn', needs: ['squad'], fn: (s, _at, day) => birthdaysOn(s.squad, day) }),
  // First names of people whose birthday starts at the coming midnight.
  defineStat({
    id: 'squad.tonightBirthdays',
    needs: ['squad'],
    fn: (s, at) => {
      const today = dayKey(at);
      return withBirthday(s.squad.people)
        .filter((p) => daysUntil(p.birthday, today) === 1)
        .map((p) => p.name.trim().split(/\s+/)[0]!)
        .sort();
    },
  }),
  defineStat({
    id: 'squad.callDays',
    needs: ['squad'],
    daily: false,
    fn: (s, _at, r) => {
      const from = r.from;
      const out: Record<Day, number> = {};
      for (const c of live(s.squad.calls)) {
        const k = dayKey(c.at);
        // A call logged long after the day it is for does not earn Spark.
        if (k >= from && k <= r.to && madeNear(k, c.createdAt)) out[k] = (out[k] ?? 0) + 1;
      }
      return out;
    },
  }),
  defineStat({
    id: 'squad.sparkPeople',
    needs: ['squad'],
    daily: false,
    fn: (s, _at, r) => {
      const out: Record<Day, { added: number; filled: number; talk: number }> = {};
      const put = (at: number, key: 'added' | 'filled' | 'talk') => {
        const k = dayKey(at);
        if (k < r.from || k > r.to) return;
        (out[k] ??= { added: 0, filled: 0, talk: 0 })[key] += 1;
      };
      for (const p of live(s.squad.people)) {
        if (p.id.startsWith('seed:')) continue;
        // Counted by when the record was made, not by a day it claims.
        put(p.createdAt, 'added');
        // Counted on the day it was first filled in, which later edits never move.
        if (p.filledAt !== undefined) put(p.filledAt, 'filled');
        for (const t of p.talk ?? []) if (t.doneAt !== undefined && !t.id.startsWith('seed:')) put(t.doneAt, 'talk');
      }
      return out;
    },
  }),
  defineStat({
    id: 'squad.calledAllMonth',
    needs: ['squad'],
    fn: (s, at) => {
      const from = dayKey(at - 30 * 86_400_000);
      const people = live(s.squad.people).filter((p) => !p.id.startsWith('seed:'));
      if (people.length === 0) return null;
      const called = new Set(live(s.squad.calls).filter((c) => dayKey(c.at) >= from).map((c) => c.personId));
      return people.every((p) => called.has(p.id));
    },
  }),
  defineStat({
    id: 'squad.callLogs',
    needs: ['squad'],
    daily: false,
    fn: (s, _at, id) => live(s.squad.calls).filter((c) => c.personId === id).sort((a, b) => b.at - a.at),
  }),
  // Squad accounts arrive in P2. Until then nobody shares with you and you share with nobody.
  defineStat({ id: 'squad.sharingWithMe', needs: ['squad'], daily: false, fn: () => 0 }),
  defineStat({ id: 'squad.iAmSharing', needs: ['squad'], daily: false, fn: () => 0 }),
]);
