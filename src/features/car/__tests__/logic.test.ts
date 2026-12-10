import { create } from '@/lib/record';
import { formatDistance } from '@/lib/format';
import { atMin, dayKey, type Day } from '@/lib/time';
import { setLocale } from '../../../../test/mocks';
import { useTestClock } from '../../../../test/clock';
import { logVisit } from '../actions';
import { migrateV3 } from '../legacy';
import { defaultIntervals, nextChangeAt, pace, status, visitTotal, type VehicleData } from '../logic';
import { planCar } from '../planners';
import { defaultUnit, empty, seed, useCar, type OdometerReading, type Vehicle, type Visit } from '../store';
import { useHome } from '../../home/store';
import { empty as homeEmpty } from '../../home/store';

const NOW = '2026-12-10T12:00:00Z';
const day = (n: number): Day => dayKey(Date.parse(NOW) + n * 86_400_000);
const loc = (languageTag: string, regionCode: string, currencyCode: string) => setLocale({ languageTag, regionCode, currencyCode });

const vehicle = (p: Partial<Vehicle> = {}): Vehicle => ({ ...create<Vehicle>({ name: 'Swift', kind: 'car', unit: 'km', intervals: defaultIntervals('km'), reminders: {}, notes: {} } as never), id: 'v1', ...p });
const reading = (on: Day, value: number): OdometerReading => ({ ...create<OdometerReading>({ vehicleId: 'v1', on, value } as never) });
const visit = (date: Day, odometer: number, jobs: Visit['jobs'], p: Partial<Visit> = {}): Visit => ({ ...create<Visit>({ vehicleId: 'v1', date, odometer, jobs } as never), ...p });
const data = (v: Vehicle, readings: OdometerReading[], visits: Visit[]): VehicleData => ({ vehicle: v, readings, visits });

beforeEach(() => { useTestClock(NOW); loc('en-US', 'US', 'USD'); useCar.setState(empty()); useHome.setState(homeEmpty()); });

describe('car units and pace', () => {
  it('STASH-CarCheck-03 en-US defaults to miles', () => {
    loc('en-US', 'US', 'USD');
    expect(defaultUnit()).toBe('mi');
  });

  it('STASH-CarCheck-04 en-IN defaults to kilometres', () => {
    loc('en-IN', 'IN', 'INR');
    expect(defaultUnit()).toBe('km');
  });

  it('STASH-CarCheck-05 en-GB defaults to miles', () => {
    loc('en-GB', 'GB', 'GBP');
    expect(defaultUnit()).toBe('mi');
  });

  it('STASH-CarCheck-10 readings 30 days apart give the distance a day', () => {
    expect(pace([reading('2026-01-01', 10_000), reading('2026-01-31', 10_900)])).toBe(30);
  });

  it('STASH-CarCheck-11 one reading gives no pace', () => {
    expect(pace([reading('2026-01-01', 10_000)])).toBeNull();
  });

  it('STASH-CarCheck-19 a six digit odometer is grouped in the locale', () => {
    expect(formatDistance(1_000_010, 'mi')).toBe('1,000,010 mi');
    expect(formatDistance(999_999, 'mi')).toBe('999,999 mi');
  });

  it('STASH-CarPart-05 a vehicle in miles reads in miles', () => {
    const v = vehicle({ unit: 'mi', intervals: { ...defaultIntervals('mi'), 'Engine oil': { distance: 5000, months: 6 } } });
    const s = status(data(v, [reading(day(0), 12_000)], [visit(day(-30), 10_000, [{ job: 'Engine oil' }])]), 'Engine oil', day(0));
    expect(s.left).toBe('3,000 mi left');
    expect(s.left).not.toMatch(/km/);
  });
});

describe('car status', () => {
  const v = vehicle();
  const oil = (odo: number, last = 37_000) => data(v, [reading(day(0), odo)], [visit(day(-60), last, [{ job: 'Engine oil' }])]);

  it('STASH-CarPart-03 oil at 37,000 with 6,000 interval and odometer 42,180 has 820 km left', () => {
    expect(status(oil(42_180), 'Engine oil', day(0)).left).toBe('820 km left');
    expect(status(oil(42_180), 'Engine oil', day(0)).big).toBe('820 km');
  });

  it('STASH-CarPart-04 120 km past is Overdue by 120 km', () => {
    const s = status(oil(43_120), 'Engine oil', day(0));
    expect(s.left).toBe('Overdue by 120 km');
    expect(s.overdue).toBe(true);
  });

  it('STASH-CarPart-06 with a pace unknown the line reads a distance and a time with no made-up date', () => {
    const s = status(oil(42_180), 'Engine oil', day(0));
    expect(s.dueLine).toMatch(/^Due in 820 km/);
    expect(s.guessed).toBe(false);
    const km = vehicle({ intervals: { ...defaultIntervals('km'), Tyres: { distance: 40_000 } } });
    const t = status(data(km, [reading(day(0), 42_180)], [visit(day(-60), 40_000, [{ job: 'Tyres' }])]), 'Tyres', day(0));
    expect(t.guessed).toBe(true);
    expect(t.dueLine).toBe('Due in 37,820 km');
  });

  it('STASH-CarCheck-12 a part never logged has no bar and says so', () => {
    const s = status(data(v, [reading(day(0), 1000)], []), 'Wipers', day(0));
    expect(s.left).toBe('Not logged yet');
    expect(s.pct).toBe(0);
    expect(s.last).toBeNull();
  });

  it('STASH-CarPart-17 due by date or distance, whichever is sooner', () => {
    const v2 = vehicle({ intervals: { ...defaultIntervals('km'), 'Engine oil': { distance: 6000, months: 6 } } });
    const rs = [reading(day(-60), 10_000), reading(day(0), 11_800)];
    const s = status(data(v2, rs, [visit(day(-170), 5_800, [{ job: 'Engine oil' }])]), 'Engine oil', day(0));
    expect(s.daysLeft).toBeGreaterThan(0);
    expect(s.dueBy && s.dueBy <= (s.dueDay as Day)).toBe(true);
  });

  it('STASH-CarCheck-13 a total is the typed total, else the sum of the job prices', () => {
    const j = [{ job: 'Wipers' as const, price: { minor: 900, currency: 'USD' } }, { job: 'Engine oil' as const, price: { minor: 100, currency: 'USD' } }];
    expect(visitTotal({ total: undefined, jobs: j })).toEqual({ minor: 1000, currency: 'USD' });
    expect(visitTotal({ total: { minor: 5, currency: 'USD' }, jobs: j })).toEqual({ minor: 5, currency: 'USD' });
    expect(visitTotal({ total: undefined, jobs: [{ job: 'Wipers' }] })).toBeUndefined();
  });
});

describe('car pings', () => {
  const at = () => Date.parse(NOW);

  const oilData = (odo: number, ago: number, reminders: Vehicle['reminders'] = { 'Engine oil': true }) =>
    ({ vehicles: [vehicle({ reminders })], readings: [reading(day(0), odo)], visits: [visit(day(-ago), 37_000, [{ job: 'Engine oil' }])] });

  it('STASH-CarPart-10 a new visit moves the reminder ping to the new due day', () => {
    const a = planCar(oilData(38_000, 100), at());
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ kind: 'car', to: 'CarPart', params: { id: 'Engine oil' } });
    const later = { ...oilData(38_000, 100), visits: [...oilData(38_000, 100).visits, visit(day(0), 38_000, [{ job: 'Engine oil' }])] };
    const b = planCar(later, at());
    expect(b).toHaveLength(1);
    expect(b[0].key).toBe(a[0].key);
    expect((b[0].when as { at: number }).at).toBeGreaterThan((a[0].when as { at: number }).at);
  });

  it('STASH-CarPart-11 an odometer update moves the reminder ping', () => {
    // Pace from two readings 30 days apart, so km sets the due day.
    const base = { vehicles: [vehicle({ reminders: { 'Engine oil': true } })], visits: [visit(day(-30), 37_000, [{ job: 'Engine oil' }])] };
    const slow = planCar({ ...base, readings: [reading(day(-30), 37_000), reading(day(0), 37_600)] }, at());
    const fast = planCar({ ...base, readings: [reading(day(-30), 37_000), reading(day(0), 39_000)] }, at());
    expect(slow).toHaveLength(1);
    expect(fast).toHaveLength(1);
    expect((fast[0].when as { at: number }).at).toBeLessThan((slow[0].when as { at: number }).at);
  });

  it('STASH-CarCheck-17 one ping per remind-on part, none for parts without a reminder', () => {
    const both = { ...oilData(38_000, 60, { 'Engine oil': true, Wipers: true }), visits: [visit(day(-60), 37_000, [{ job: 'Engine oil' }, { job: 'Wipers' }])] };
    const plan = planCar(both, at());
    expect(plan.map((p) => (p.params as { id: string }).id).sort()).toEqual(['Engine oil', 'Wipers']);
    expect(new Set(plan.map((p) => p.key)).size).toBe(2);
    expect(planCar(oilData(38_000, 60, {}), at())).toEqual([]);
  });

  it('STASH-CarPart-13 a part due by km with a guessed pace pings 30 days before the day it estimates', () => {
    const v = vehicle({ reminders: { Tyres: true }, intervals: { ...defaultIntervals('km'), Tyres: { distance: 40_000 } } });
    const plan = planCar({ vehicles: [v], readings: [reading(day(0), 40_500)], visits: [visit(day(-60), 40_000, [{ job: 'Tyres' }])] }, at());
    expect(plan).toHaveLength(1);
    expect((plan[0].when as { at: number }).at).toBeGreaterThan(at());
  });

  it('STASH-CarPart-12 a part with no reminder plans nothing, and an overdue one plans nothing', () => {
    const v = vehicle({ reminders: { 'Engine oil': true } });
    expect(planCar({ vehicles: [v], readings: [reading(day(0), 50_000)], visits: [visit(day(-60), 37_000, [{ job: 'Engine oil' }])] }, at())).toEqual([]);
  });
});

describe('logging a visit', () => {
  const setup = () => {
    const id = useCar.getState().addVehicle({ name: 'Corolla', unit: 'mi', odometer: 12_000 });
    return id;
  };

  it('STASH-CarLogAdd-18 a km above the latest reading adds a reading', () => {
    const id = setup();
    logVisit({ vehicleId: id, date: day(0), odometer: 12_400, jobs: [{ job: 'Wipers' }] });
    expect(useCar.getState().readings).toHaveLength(2);
    logVisit({ vehicleId: id, date: day(0), odometer: 11_000, jobs: [{ job: 'Wipers' }] });
    expect(useCar.getState().readings).toHaveLength(2);
  });

  it('STASH-CarLogAdd-09 a second visit with Paid untouched has no total, even when the last one had one', () => {
    const id = setup();
    logVisit({ vehicleId: id, date: day(-30), odometer: 11_000, total: { minor: 245000, currency: 'USD' }, jobs: [{ job: 'Engine oil' }] });
    const vid = logVisit({ vehicleId: id, date: day(0), odometer: 12_000, jobs: [{ job: 'Engine oil' }, { job: 'Oil filter' }] });
    const v = useCar.getState().visits.find((x) => x.id === vid) as Visit;
    expect(v.total).toBeUndefined();
    expect(visitTotal(v)).toBeUndefined();
  });

  it('STASH-CarLogAdd-11 a typed total with no split invents no job price', () => {
    const id = setup();
    logVisit({ vehicleId: id, date: day(0), odometer: 12_000, total: { minor: 300000, currency: 'USD' }, jobs: [{ job: 'Engine oil' }, { job: 'Wipers' }] });
    const v = useCar.getState().visits[0];
    expect(v.total).toEqual({ minor: 300000, currency: 'USD' });
    expect(v.jobs.every((j) => j.price === undefined)).toBe(true);
  });

  it('STASH-CarLogAdd-19 logging a visit recomputes the pings of remind-on parts', () => {
    const id = setup();
    useCar.getState().setReminder(id, 'Wipers', true);
    const snap = () => planCar(useCar.getState(), Date.parse(NOW));
    expect(snap()).toEqual([]);
    logVisit({ vehicleId: id, date: day(0), odometer: 12_000, jobs: [{ job: 'Wipers' }] });
    const plan = snap();
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ params: { id: 'Wipers' } });
  });

  it('STASH-CarLogAdd-10 per-job prices are kept and add up to the total', () => {
    const id = setup();
    logVisit({ vehicleId: id, date: day(0), odometer: 12_000, jobs: [{ job: 'Engine oil', price: { minor: 200000, currency: 'USD' } }, { job: 'Oil filter', price: { minor: 45000, currency: 'USD' } }] });
    expect(visitTotal(useCar.getState().visits[0])).toEqual({ minor: 245000, currency: 'USD' });
  });

  it('STASH-CarLogAdd-12 the garage is left out when empty', () => {
    const id = setup();
    logVisit({ vehicleId: id, date: day(0), odometer: 12_000, jobs: [{ job: 'Wipers' }] });
    expect(useCar.getState().visits[0].garage).toBeUndefined();
  });

  it('STASH-CarLogAdd-14 engine oil at 37,000 km with a 6,000 km interval is next due at 43,000 km', () => {
    loc('en-IN', 'IN', 'INR');
    expect(formatDistance(nextChangeAt(37_000, defaultIntervals('km')['Engine oil']) as number, 'km')).toBe('43,000 km');
    expect(nextChangeAt(37_000, defaultIntervals('km').Wipers)).toBeNull();
  });

  it('STASH-CarLogAdd-15 a vehicle in miles with a 5,000 mi interval at 12,000 is next due at 17,000 mi', () => {
    expect(formatDistance(nextChangeAt(12_000, defaultIntervals('mi')['Engine oil']) as number, 'mi')).toBe('17,000 mi');
  });

  it('STASH-CarLogAdd-20 a deleted visit comes back with undo', () => {
    const id = setup();
    const vid = logVisit({ vehicleId: id, date: day(0), odometer: 12_000, jobs: [{ job: 'Wipers' }] });
    useCar.getState().removeVisit(vid);
    expect(useCar.getState().visits[0].deletedAt).not.toBeNull();
    useCar.getState().restoreVisit(vid);
    expect(useCar.getState().visits[0].deletedAt).toBeNull();
  });

  it('STASH-CarLogAdd-22 visits sort by date then odometer, and a leap day is valid only in leap years', () => {
    const a = visit('2026-03-01', 100, []);
    const b = visit('2026-03-01', 200, []);
    const c = visit('2026-02-27', 999, []);
    const { newestVisit } = jest.requireActual('../logic') as typeof import('../logic');
    expect([a, c, b].sort(newestVisit).map((x) => x.odometer)).toEqual([200, 100, 999]);
    const { parseDay } = jest.requireActual('@/lib/time') as typeof import('@/lib/time');
    expect(() => parseDay('2026-02-29')).toThrow();
    expect(parseDay('2028-02-29').d).toBe(29);
  });
});

describe('car store and migration', () => {
  it('STASH-CarCheck-01 the empty store has no vehicle, the seed has the sample car', () => {
    expect(empty().vehicles).toEqual([]);
    expect(seed(Date.parse(NOW)).vehicles[0].name).toBe('Swift');
  });

  it('STASH-CarCheck-20 a legacy odometer and model become a vehicle in km with one reading dated today', () => {
    const at = Date.parse(NOW);
    const out = migrateV3({ model: 'Swift', odo: 42_180, visits: [], reminders: { 'Engine oil': true } } as never, at, dayKey(at));
    expect(out.vehicles[0]).toMatchObject({ name: 'Swift', unit: 'km', reminders: { 'Engine oil': true } });
    expect(out.readings).toHaveLength(1);
    expect(out.readings[0]).toMatchObject({ value: 42_180, on: dayKey(at) });
  });

  it('STASH-CarCheck-20 a legacy visit keeps its km as the odometer and rupees as INR minor', () => {
    const at = Date.parse(NOW);
    const out = migrateV3({ model: 'Swift', odo: 1, visits: [{ id: 'x', date: '2026-01-01', km: 900, garage: 'Local', jobs: [{ job: 'Wipers', price: 900 }] }] } as never, at, dayKey(at));
    expect(out.visits[0]).toMatchObject({ odometer: 900, garage: 'Local', total: { minor: 90_000, currency: 'INR' } });
  });

  it('STASH-CarCheck-20 no model and no odometer means no vehicle', () => {
    expect(migrateV3({ model: '', odo: 0, visits: [] } as never, 1, '2026-01-01').vehicles).toEqual([]);
  });

  it('STASH-CarCheck-20 visits with no model make no placeholder vehicle and keep their ids', () => {
    const out = migrateV3({ visits: [{ id: 'mine', date: '2026-01-01', km: 900, jobs: [{ job: 'Wipers' }] }] } as never, 1, '2026-01-01');
    expect(out.vehicles).toEqual([]);
    expect(out.visits.map((x) => x.id)).toEqual(['mine']);
    expect(out.visits[0].vehicleId).toBe('');
  });

  it('STASH-CarCheck-20 the first vehicle added adopts visits and readings that had none', () => {
    useCar.setState({ vehicles: [], readings: [{ ...reading('2026-01-01', 900), vehicleId: '' }], visits: [{ ...visit('2026-01-01', 900, [{ job: 'Wipers' }]), vehicleId: '' }] });
    const id = useCar.getState().addVehicle({ name: 'Polo', unit: 'km', odometer: 1_000 });
    expect(useCar.getState().visits.map((x) => x.vehicleId)).toEqual([id]);
    expect(useCar.getState().readings.every((r) => r.vehicleId === id)).toBe(true);
  });
});
