import { create } from '@/lib/record';
import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { expand } from '@/lib/notify';
import { daysUntil, dueIn, dueLabel, heroPeople, heroSub, midnightLine, normalizePhone, nudgeTime, statusLine, turnsLabel, wishInstant, wishYear } from '../logic';
import { planSquad } from '../planners';
import { empty, useSquad, type CallLog, type Person, type SquadData } from '../store';
import { findPeopleByName, logCall, squadMapPeople } from '../actions';
import '../selectors';

const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const DAY = 864e5;
const person = (o: Partial<Person>) => create<Person>({ name: 'X', rel: 'Friend', everyDays: null, ...o } as never, NOW);
const callAt = (personId: string, at: number) => create<CallLog>({ personId, at, source: 'manual' }, NOW);
const data = (people: Person[], calls: CallLog[] = []): SquadData => ({ ...empty(), people, calls });
const keys = (s: SquadData, at = NOW) => planSquad(s, at).map((r) => r.key).sort();

describe('squad logic', () => {
  it('SQUAD-People-03 a birthday 6 days away is the hero', () => {
    const p = person({ name: 'Asha', birthday: { d: 16, m: 11 } });
    expect(heroPeople([p], '2026-12-10')).toEqual({ people: [p], inDays: 6 });
  });

  it('SQUAD-People-04 a birthday 8 days away is not the hero', () => {
    expect(heroPeople([person({ birthday: { d: 18, m: 11 } })], '2026-12-10')).toBeNull();
  });

  it('SQUAD-People-05 three people sharing tomorrow all show, sorted by name', () => {
    const ps = ['Zed', 'Amy', 'Kit'].map((name) => person({ name, birthday: { d: 11, m: 11 } }));
    expect(heroPeople(ps, '2026-12-10')?.people.map((p) => p.name)).toEqual(['Amy', 'Kit', 'Zed']);
  });

  it('SQUAD-People-06 29 Feb with mar1 is 2 days away on 27 Feb 2027', () => {
    expect(daysUntil({ d: 29, m: 1, feb29: 'mar1' }, '2027-02-27')).toBe(2);
    expect(daysUntil({ d: 29, m: 1 }, '2027-02-27')).toBe(1);
  });

  it('SQUAD-People-07 every 14 days, last call 21 days ago reads 7 days late', () => {
    const p = person({ everyDays: 14 });
    const n = dueIn(p, [callAt(p.id, NOW - 21 * DAY)], p.id, '2026-12-10');
    expect(dueLabel(n!)).toBe('7 days late');
    expect(dueLabel(-1)).toBe('1 day late');
    expect(dueLabel(0)).toBe('Today');
  });

  it('SQUAD-People-10 the wish is due at 00:00 on the day in their zone', () => {
    const p = person({ birthday: { d: 12, m: 11 }, tz: 'Asia/Dubai' });
    expect(wishInstant(p, 2026)).toBe(Date.UTC(2026, 11, 11, 20, 0, 0));
  });

  it('SQUAD-People-11 a birthday on a DST change day is at local midnight', () => {
    const p = person({ birthday: { d: 29, m: 2 }, tz: 'Europe/London' });
    expect(wishInstant(p, 2026)).toBe(atMin('2026-03-29', 0, 'Europe/London'));
    expect(wishInstant(p, 2026)).toBe(Date.UTC(2026, 2, 29, 0, 0, 0));
    const ny = person({ birthday: { d: 2, m: 10 }, tz: 'America/New_York' });
    expect(wishInstant(ny, 2026)).toBe(Date.UTC(2026, 10, 2, 5, 0, 0));
  });

  it('SQUAD-Person-03 hero sub line says how late the call is', () => {
    const p = person({ everyDays: 14 });
    expect(heroSub(p, [callAt(p.id, NOW - 21 * DAY)], '2026-12-10')).toBe('You set every 14 days (7 days late)');
    expect(heroSub(p, [callAt(p.id, NOW - 2 * DAY)], '2026-12-10')).toBe('You set every 14 days');
    expect(heroSub(person({}), [], '2026-12-10')).toBe('No call gap set');
  });

  it('SQUAD-Person-12 turns n counts the coming birthday', () => {
    expect(turnsLabel({ d: 3, m: 2, y: 2000 }, '2026-12-10')).toBe('turns 27');
    expect(turnsLabel({ d: 20, m: 11, y: 2000 }, '2026-12-10')).toBe('turns 26');
    expect(turnsLabel({ d: 20, m: 11 }, '2026-12-10')).toBeNull();
    expect(wishYear({ d: 1, m: 0 }, '2026-12-31')).toBe(2027);
  });

  it('SQUAD-Person-11 the birthday line names their city only when their zone differs', () => {
    expect(midnightLine({ tz: 'Asia/Dubai', city: 'Dubai' }, 'Europe/London')).toBe('Midnight in Dubai');
    expect(midnightLine({ tz: 'Europe/London', city: 'London' }, 'Europe/London')).toBe('Midnight, your time');
    expect(midnightLine({ city: 'Atlantis' }, 'Europe/London')).toBe('Midnight, your time');
  });

  it('SQUAD-PersonAdd-12 phone numbers become E.164 with the region code', () => {
    expect(normalizePhone('98765 43210', '91')).toBe('+919876543210');
    expect(normalizePhone('020 7946 0958', '44')).toBe('+442079460958');
    expect(normalizePhone('+44 20 7946 0958', '91')).toBe('+442079460958');
    expect(normalizePhone('abc')).toBe('');
  });

  it('SQUAD-Midnight-08 after 8 am the nudge is 6 pm and reads Later today', () => {
    const p = person({});
    const at = atMin('2026-12-10', 9 * 60 + 30);
    expect(nudgeTime(p, at)).toEqual({ at: atMin('2026-12-10', 18 * 60), label: 'Later today' });
    expect(nudgeTime(p, atMin('2026-12-10', 5))).toEqual({ at: atMin('2026-12-10', 8 * 60), label: 'At 8 am' });
    expect(nudgeTime(p, atMin('2026-12-10', 19 * 60))).toBeNull();
  });

  it('SQUAD-Map-04 status line names the people I share with', () => {
    expect(statusLine([], '1 hour')).toBe('Ghost mode. Nobody sees you.');
    expect(statusLine(['Asha'], '1 hour')).toBe('Asha sees you for 1 hour.');
    expect(statusLine(['Asha', 'Papa', 'Nani'], '1 hour')).toBe('Asha, Papa and Nani see you for 1 hour.');
    expect(statusLine(['Asha', 'Papa', 'Nani', 'A', 'B'], '8 hours')).toBe('Asha, Papa and 3 more see you for 8 hours.');
  });
});

describe('squad pings', () => {
  it('SQUAD-People-12 a birthday plans eve 9 pm, 12 am and 8 am wish pings that bypass quiet hours', () => {
    const p = person({ name: 'Asha Rao', birthday: { d: 3, m: 2 } });
    const reqs = planSquad(data([p]), NOW);
    expect(reqs.map((r) => r.key).sort()).toEqual([`wish:${p.id}:am`, `wish:${p.id}:eve`, `wish:${p.id}:mid`]);
    const at = (k: string) => expand(reqs.find((r) => r.key === `wish:${p.id}:${k}`)!, NOW, 400, { max: 1 })[0]!.at;
    expect(at('eve')).toBe(atMin('2027-03-02', 21 * 60));
    expect(at('mid')).toBe(atMin('2027-03-03', 0));
    expect(at('am')).toBe(atMin('2027-03-03', 8 * 60));
    const mid = reqs.find((r) => r.key.endsWith(':mid'))!;
    expect(mid.title).toBe('It’s Asha’s birthday');
    expect(mid.params).toEqual({ id: p.id });
    expect(mid.to).toBe('Midnight');
    expect(reqs.every((r) => r.kind === 'wish' && r.quiet === 'bypass' && r.publicTitle === 'Birthday')).toBe(true);
  });

  it('SQUAD-People-13 a wish sent skips that year’s 8 am ping only', () => {
    const p = person({ birthday: { d: 11, m: 11 }, wishedYear: 2026 });
    const am = planSquad(data([p]), NOW).find((r) => r.key.endsWith(':am'))!;
    const rings = expand(am, NOW, 400).map((o) => o.at);
    expect(rings).toEqual([atMin('2027-12-11', 8 * 60)]);
  });

  it('SQUAD-People-15 deleted people and removed birthdays plan nothing', () => {
    const p = person({ birthday: { d: 3, m: 2 } });
    expect(keys(data([{ ...p, deletedAt: NOW }]))).toEqual([]);
    expect(keys(data([{ ...p, birthday: undefined }]))).toEqual([]);
  });

  it('SQUAD-People-25 the 12 am wish is not held by quiet hours', () => {
    const p = person({ birthday: { d: 3, m: 2 } });
    for (const r of planSquad(data([p]), NOW)) expect(r.quiet).toBe('bypass');
  });

  it('squad: the evening before a 1 March birthday is 29 Feb in a leap year', () => {
    const p = person({ birthday: { d: 1, m: 2 } });
    const eve = planSquad(data([p]), Date.UTC(2027, 5, 1)).find((r) => r.key.endsWith(':eve'))!;
    expect(eve.when).toEqual({ type: 'once', at: atMin('2028-02-29', 21 * 60) });
  });

  it('squad: a call ping rings at 6 pm on the due day, and never for an overdue call', () => {
    const p = person({ name: 'Nani', everyDays: 3 });
    const reqs = planSquad(data([p], [callAt(p.id, NOW - DAY)]), NOW);
    expect(reqs).toEqual([expect.objectContaining({ key: `squad:${p.id}:call`, kind: 'squad', title: 'Call Nani?', when: { type: 'once', at: atMin('2026-12-12', 18 * 60) }, to: 'Person', params: { id: p.id } })]);
    expect(keys(data([p], [callAt(p.id, NOW - 10 * DAY)]))).toEqual([]);
    expect(keys(data([person({ everyDays: null })]))).toEqual([]);
  });
});

describe('squad actions and stats', () => {
  beforeEach(() => useSquad.setState(empty()));

  it('SQUAD-People-08 overdue calls: most late first, ties by name, with name and pronoun', () => {
    const a = person({ name: 'Zoe', everyDays: 7, pronoun: 'her' });
    const b = person({ name: 'Ann', everyDays: 7 });
    const c = person({ name: 'Mo', everyDays: 7 });
    useSquad.setState(data([a, b, c], [callAt(a.id, NOW - 10 * DAY), callAt(b.id, NOW - 10 * DAY), callAt(c.id, NOW - 20 * DAY)]));
    expect(stat('squad.overdueCalls', undefined, NOW)).toEqual([
      { personId: c.id, name: 'Mo', pronoun: null, daysLate: 13 },
      { personId: b.id, name: 'Ann', pronoun: null, daysLate: 3 },
      { personId: a.id, name: 'Zoe', pronoun: 'her', daysLate: 3 },
    ]);
  });

  it('squad: addPerson stores no call log unless asked', () => {
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' });
    expect(useSquad.getState().calls).toEqual([]);
    expect(useSquad.getState().people.find((p) => p.id === id)?.everyDays).toBeNull();
    useSquad.getState().addPerson({ name: 'Bo', rel: 'Friend' }, { spokeRecently: true });
    expect(useSquad.getState().calls).toHaveLength(1);
  });

  it('SQUAD-PersonAdd-14 delete then restore brings the person, their logs and their pings back', () => {
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', birthday: { d: 3, m: 2 } }, { spokeRecently: true });
    const old = useSquad.getState().addPerson({ name: 'Old', rel: 'Friend' });
    void old;
    useSquad.getState().deletePerson(id);
    expect(planSquad(useSquad.getState(), NOW).filter((r) => r.ownerId === id)).toEqual([]);
    expect(useSquad.getState().calls.every((c) => c.deletedAt !== null)).toBe(true);
    useSquad.getState().restorePerson(id);
    expect(planSquad(useSquad.getState(), NOW).filter((r) => r.ownerId === id)).toHaveLength(3);
    expect(useSquad.getState().calls.filter((c) => c.deletedAt === null)).toHaveLength(1);
  });

  it('squad: Quick add helpers find people and log only for live ones', () => {
    const id = useSquad.getState().addPerson({ name: 'Asha Rao', rel: 'Friend' });
    useSquad.getState().addPerson({ name: 'Rasha', rel: 'Friend' });
    expect(findPeopleByName('asha').map((p) => p.name)).toEqual(['Asha Rao', 'Rasha']);
    expect(logCall(id, 'quickadd')).not.toBeNull();
    expect(logCall('nope')).toBeNull();
    useSquad.getState().deletePerson(id);
    expect(findPeopleByName('asha rao')).toEqual([]);
  });

  it('SQUAD-Kids-07 the map lists linked people only, never kids', () => {
    useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' });
    expect(squadMapPeople()).toEqual([]);
  });
});
