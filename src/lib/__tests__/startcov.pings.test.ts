import { applyQuiet, expand, nextOccurrence, reconcile, registerPlanner, toTriggers, usePings, type PingRequest } from '../notify';
import { resetPlanners } from '../notify/engine';
import { planRecap } from '@/features/recap/planner';
import { inWindow } from '../time';
import { os } from './notify/helpers/fakeOs';
import { freshNotify } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);

const UTC = 'UTC';
const LA = 'America/Los_Angeles';
const t = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
const quiet = { on: true, from: 1320, to: 360 };
const ctx = (over: Partial<Parameters<typeof toTriggers>[1]> = {}) => ({ at: t(2027, 1, 15, 20), tz: UTC, deviceTz: UTC, quiet, briefOn: false, exact: true, ...over });
const at2330 = t(2027, 1, 15, 23, 30);
const once = (kind: PingRequest['kind'], key: string): PingRequest => ({ key, kind, ownerId: key, when: { type: 'once', at: at2330 }, title: `${kind} title`, body: 'x', to: 'Main' });

beforeEach(() => {
  freshNotify();
  resetPlanners();
});

describe('Quiet hours in the engine', () => {
  it('START-Pings-06 a water ping at 23:30 inside 22:00 to 06:00 does not ring and the 06:00 summary counts it', () => {
    const out = toTriggers([once('water', 'water:q:1')], ctx());
    expect(out.some((o) => o.at === at2330)).toBe(false);
    expect(out).toHaveLength(1);
    expect(out[0].at).toBe(t(2027, 1, 16, 6));
    expect(out[0].title).toBe('1 thing while you were away.');
    expect(out[0].body).toBe('water title');
  });

  it('START-Pings-07 a medicine ping at 23:30 in the same window still rings at 23:30', () => {
    const out = toTriggers([once('medicine', 'medicine:q:1')], ctx());
    expect(out).toHaveLength(1);
    expect(out[0].at).toBe(at2330);
    expect(out[0].title).toBe('medicine title');
  });

  it('START-Pings-08 equal start and end means no quiet hours at any minute', () => {
    for (let m = 0; m < 1440; m += 1) expect(inWindow(m, 600, 600)).toBe(false);
    const wat = once('water', 'water:q:2');
    const { ring, summaries } = applyQuiet([{ key: 'k', at: at2330, req: wat }], { on: true, from: 1320, to: 1320 }, UTC);
    expect(ring).toHaveLength(1);
    expect(summaries).toEqual([]);
  });

  it('START-Pings-09 a 02:30 ping on the spring forward day fires once, at the next valid time', () => {
    const r: PingRequest = { key: 'habit:d:1', kind: 'habit', ownerId: 'd', when: { type: 'daily', min: 150 }, title: 'Wake', body: 'x', to: 'Main' };
    // US clocks jump from 02:00 to 03:00 on 2027-03-14, so 02:30 never happens that night.
    const from = t(2027, 3, 14, 6);
    const occ = expand(r, from, 1, { tz: LA });
    const local = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: LA, day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
    expect(occ).toHaveLength(1);
    expect(local(occ[0].at)).toMatch(/^14, 03:(00|30)$/);
    expect(nextOccurrence(r, from, LA)?.at).toBe(occ[0].at);
  });
});

describe('Recap pings reconcile', () => {
  it('START-Pings-12 two recap requests are scheduled once and a second reconcile schedules nothing', async () => {
    registerPlanner('recap', [], planRecap);
    expect(usePings.getState().on.recap).toBe(true);
    expect(os.scheduled.size).toBe(0);
    const first = await reconcile('launch');
    expect(first.scheduled).toBe(2);
    expect(os.scheduled.size).toBe(2);
    expect(os.scheduleCalls).toHaveLength(2);
    const second = await reconcile('launch');
    expect(second.scheduled).toBe(0);
    expect(second.kept).toBe(2);
    expect(os.scheduleCalls).toHaveLength(2);
  });
});
