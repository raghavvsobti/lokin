import { dueLabel, everyLine } from '@/features/care/util';
import { atMin, dayKey, type Day } from '@/lib/time';
import { setLocale } from '../../../../test/mocks';
import { useTestClock } from '../../../../test/clock';
import { choresDue, nextDue, pingDayFor, pingIsLate } from '../logic';
import { dropV1Seed, kindOfName, migrateV3, V1_CHORES } from '../legacy';
import { planHome } from '../planners';
import { empty, seed, useHome, type Chore } from '../store';
import { markServiceDone } from '../actions';
import '../selectors';
import { stat } from '@/lib/stats';

const NOW = '2026-12-10T12:00:00Z';
const day = (n: number): Day => dayKey(Date.parse(NOW) + n * 86_400_000);

beforeEach(() => { useTestClock(NOW); setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' }); useHome.setState(empty()); });

const input = (p: Partial<Chore> = {}) => ({ name: 'AC', for: 'Home', kind: 'other' as const, everyMonths: 4, remindDays: 14, remindMin: 540, note: '', ...p }) as never;

describe('home dates', () => {
  it('STASH-Home-05 due labels say overdue, today, in N days and month and year', () => {
    const today = '2026-12-10';
    expect(dueLabel(day(-3), today).text).toBe('3 days overdue');
    expect(dueLabel(today, today).text).toBe('Today');
    expect(dueLabel(day(18), today).text).toBe('In 18 days');
    expect(dueLabel(day(200), today).text).toBe('June 2027');
    expect(dueLabel(day(-3), today).overdue).toBe(true);
    expect(dueLabel(day(5), today).soon).toBe(true);
  });

  it('STASH-HomeAdd-01 the repeat line reads every N months or years', () => {
    expect([1, 6, 12, 24, 9].map(everyLine)).toEqual(['Every month', 'Every 6 months', 'Every year', 'Every 2 years', 'Every 9 months']);
  });

  it('STASH-Home-16 a yearly chore done on 29 Feb 2024 is next due 28 Feb 2025', () => {
    expect(nextDue({ lastDone: '2024-02-29', everyMonths: 12, createdAt: 0 })).toBe('2025-02-28');
  });

  it('STASH-HomeAdd-19 saving a yearly chore last done 29 Feb 2024 stores a next due of 28 Feb 2025', () => {
    useTestClock('2024-12-01T12:00:00Z');
    const id = useHome.getState().add(input({ lastDone: '2024-02-29', everyMonths: 12 }));
    expect(nextDue(useHome.getState().chores.find((c) => c.id === id) as Chore)).toBe('2025-02-28');
  });

  it('STASH-Home-17 a chore due tomorrow reads In 1 day before midnight and Today after it', () => {
    useTestClock('2026-12-10T23:59:00');
    expect(dueLabel('2026-12-11', dayKey()).text).toBe('In 1 day');
    useTestClock('2026-12-11T00:01:00');
    expect(dueLabel('2026-12-11', dayKey()).text).toBe('Today');
  });

  it('STASH-HomeAdd-03 a chore never done, every 4 months, is due four months from today', () => {
    const at = useTestClock('2026-12-10T12:00:00Z');
    expect(nextDue({ everyMonths: 4, createdAt: at })).toBe('2027-04-10');
  });

  it('STASH-Home-08 every 4 months last done 31 Jan stays on the last day of June', () => {
    expect(nextDue({ lastDone: '2026-01-31', everyMonths: 4, createdAt: 0 })).toBe('2026-05-31');
  });
});

describe('chores', () => {
  it('STASH-Home-06 chores come back overdue first, then by due day', () => {
    const mk = (n: number, name: string) => ({ ...(input({ name, firstDue: day(n) }) as object), id: name, createdAt: 0, updatedAt: 0, deletedAt: null }) as Chore;
    const list = choresDue([mk(40, 'far'), mk(5, 'soon'), mk(-2, 'late')], 365, day(0));
    expect(list.map((c) => c.name)).toEqual(['late', 'soon', 'far']);
    expect(choresDue([mk(40, 'far')], 30, day(0))).toEqual([]);
  });

  it('STASH-Home-08 Done today moves the last done day and the ping', () => {
    useTestClock('2026-06-01T06:00:00Z');
    const id = useHome.getState().add(input({ lastDone: '2026-01-31' }));
    const before = useHome.getState().chores[0].pingDay;
    useHome.getState().markDone(id, '2026-06-01');
    const c = useHome.getState().chores[0];
    expect(c.lastDone).toBe('2026-06-01');
    expect(nextDue(c)).toBe('2026-10-01');
    expect(c.pingDay).not.toBe(before);
    expect(c.pingDay).toBe('2026-09-17');
  });

  it('STASH-Home-09 Done writes a ChoreLog entry', () => {
    const id = useHome.getState().add(input({ lastDone: '2026-01-31' }));
    useHome.getState().markDone(id, '2026-06-01');
    expect(useHome.getState().logs).toHaveLength(1);
    expect(useHome.getState().logs[0]).toMatchObject({ choreId: id, doneOn: '2026-06-01', deletedAt: null });
  });

  it('STASH-Home-09 Undo after Done gives back the old last done day and drops the log', () => {
    const id = useHome.getState().add(input({ lastDone: '2026-01-31' }));
    const logId = useHome.getState().markDone(id, day(0)) as string;
    useHome.getState().undoDone(logId);
    const st = useHome.getState();
    expect(st.chores[0].lastDone).toBe('2026-01-31');
    expect(st.logs[0].deletedAt).not.toBeNull();
  });

  it('STASH-Home-09 Undo after Done on a never-done chore gives back its first due day', () => {
    const id = useHome.getState().add(input({ firstDue: day(30) }));
    const logId = useHome.getState().markDone(id, day(0)) as string;
    useHome.getState().undoDone(logId);
    expect(useHome.getState().chores[0]).toMatchObject({ firstDue: day(30) });
    expect(useHome.getState().chores[0].lastDone).toBeUndefined();
  });

  it('STASH-Home-13 a deleted chore leaves the list and comes back with undo', () => {
    const id = useHome.getState().add(input());
    useHome.getState().remove(id);
    expect(choresDue(useHome.getState().chores, 999, day(0))).toEqual([]);
    useHome.getState().restore(id);
    expect(choresDue(useHome.getState().chores, 999, day(0))).toHaveLength(1);
  });

  it('STASH-Home-12 a PUC chore renamed is still found by its kind', () => {
    expect(kindOfName('Car PUC', 'Car')).toBe('puc');
    expect(kindOfName('Car service', 'Car')).toBe('service');
    expect(kindOfName('Wash', 'Car')).toBe('other');
    expect(kindOfName('Car PUC', 'Home')).toBe('other');
    const id = useHome.getState().add(input({ name: 'Pollution check', for: 'Car', kind: 'puc' }));
    useHome.getState().update(id, { name: 'Pollution check 2' });
    expect(useHome.getState().chores[0].kind).toBe('puc');
  });

  it('STASH-CarLogAdd-17 a full service marks the service chore done by kind, even when renamed', () => {
    useHome.getState().add(input({ name: 'Garage visit', for: 'Car', kind: 'service', lastDone: '2025-01-01' }));
    markServiceDone('2026-12-09');
    expect(useHome.getState().chores[0].lastDone).toBe('2026-12-09');
  });
});

describe('home pings', () => {
  const chore = (p: Partial<Chore>): Chore => ({ ...(input(p) as object), id: 'c1', createdAt: 0, updatedAt: 0, deletedAt: null }) as Chore;

  it('STASH-HomeAdd-06 remind 1 month before at 08:00 rings at 08:00 local, 30 days before due', () => {
    const at = useTestClock(NOW);
    const due = day(100);
    const c = chore({ firstDue: due, remindDays: 30, remindMin: 480 });
    const d = pingDayFor(c, at) as Day;
    expect(d).toBe(day(70));
    const plan = planHome([{ ...c, pingDay: d }], at);
    expect(plan).toHaveLength(1);
    expect(plan[0].when).toEqual({ type: 'once', at: atMin(d, 480) });
    expect(plan[0].kind).toBe('home');
  });

  it('STASH-HomeAdd-12 a reminder day already past, due in 3 days, rings at the next 9 am only', () => {
    const at = useTestClock(NOW);
    const c = chore({ firstDue: day(3), remindDays: 14, remindMin: 540 });
    expect(pingIsLate(c, at)).toBe(true);
    expect(pingDayFor(c, at)).toBe(day(1));
  });

  it('STASH-HomeAdd-13 saving an overdue chore stores no ping day and plans nothing, with no one-minute fallback', () => {
    const at = useTestClock(NOW);
    useHome.getState().add(input({ lastDone: '2026-01-01', everyMonths: 4 }));
    const c = useHome.getState().chores[0];
    expect(c.pingDay).toBeUndefined();
    expect(planHome(useHome.getState().chores, at)).toEqual([]);
    expect(planHome(useHome.getState().chores, at + 60_000)).toEqual([]);
  });

  it('STASH-Home-14 an overdue chore plans no ping, and nothing is in the past', () => {
    const at = useTestClock(NOW);
    const c = chore({ firstDue: day(-2), remindDays: 14 });
    expect(pingDayFor(c, at)).toBeNull();
    expect(planHome([{ ...c, pingDay: day(-5) }], at)).toEqual([]);
  });

  it('STASH-Home-14 the ping day is moved forward when the first choice is past', () => {
    const at = useTestClock('2026-12-10T22:00:00Z');
    const c = chore({ firstDue: day(5), remindDays: 14, remindMin: 540 });
    const d = pingDayFor(c, at) as Day;
    expect(atMin(d, 540)).toBeGreaterThan(at);
  });
});

describe('home stats', () => {
  it('STASH-Home-18 home.choresDue counts 2 due of 5 chores, overdue first', () => {
    for (const [name, due] of [['a', 40], ['b', 5], ['c', -2], ['d', 90], ['e', 200]] as const) useHome.getState().add(input({ name, firstDue: day(due) }));
    const due = stat('home.choresDue', 30);
    expect(due?.map((x) => x.name)).toEqual(['c', 'b']);
    expect(due?.[0].inDays).toBe(-2);
  });
});

describe('home store and migration', () => {
  it('STASH-Home-02 the empty store has no chores or warranties, and the seed does', () => {
    expect(empty().chores).toEqual([]);
    expect(empty().warranties).toEqual([]);
    expect(seed(Date.parse(NOW)).chores.length).toBeGreaterThan(0);
  });

  it('STASH-Home-11 a stored warranty is data, kept after it ends', () => {
    const id = useHome.getState().addWarranty({ name: 'Washing machine', until: day(-100) } as never);
    expect(useHome.getState().warranties.find((w) => w.id === id)?.until).toBe(day(-100));
  });

  it('STASH-HomeAdd-20 a legacy chore named Car PUC gets kind puc, Car service gets service', () => {
    const out = migrateV3({
      chores: [
        { id: 'a', name: 'Car PUC', for: 'Car', everyMonths: 12, lastDone: '2025-01-01', remindDays: 14 },
        { id: 'b', name: 'Car service', for: 'Car', everyMonths: 6, lastDone: '2025-01-01', remindDays: 14 },
        { id: 'c', name: 'AC cleaning', for: 'Home', everyMonths: 4, lastDone: '2025-01-01', remindDays: 7 },
      ] as never,
    }, Date.parse(NOW));
    expect(out.chores.map((c) => c.kind)).toEqual(['puc', 'service', 'other']);
    expect(out.chores.every((c) => c.remindMin === 540)).toBe(true);
  });

  it('STASH-HomeAdd-20 untouched v1 sample chores are dropped', () => {
    const out = dropV1Seed({ chores: V1_CHORES.map((c) => ({ ...c })) as never, warranties: [] });
    expect(out.chores).toEqual([]);
  });
});
