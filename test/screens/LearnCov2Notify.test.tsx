import '@/features/recap/planner';

import { planRecap } from '@/features/recap/planner';
import { empty as recapEmpty, useRecap } from '@/features/recap/store';
import { reconcile, toTriggers, usePings } from '@/lib/notify';
import { useLedger } from '@/lib/notify/ledger';
import { atMin } from '@/lib/time';
import { os } from '../../src/lib/__tests__/notify/helpers/fakeOs';
import { freshNotify, NOW } from '../../src/lib/__tests__/notify/helpers/setup';
import { useTestClock } from '../clock';

jest.mock('expo-notifications', () => require('../../src/lib/__tests__/notify/helpers/fakeOs').notificationsMock);

/** The recap planner and the engine: when the two recap pings are asked for, and what happens when they are off. */

const snap = (weeklyMin = 1200, monthlyMin = 540) => ({ recap: { ...recapEmpty(), prefs: { weeklyMin, monthlyMin, hideNamesInCopy: null } } }) as never;
const localParts = (at: number, tz: string) => {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
  const get = (t: string) => f.find((p) => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
};

describe('recap planner', () => {
  it('LEARN-Report-40 on Sunday 6 Dec at 19:00 with the weekly time at 20:00 the recap is asked for that evening', () => {
    const at = useTestClock('2026-12-06T19:00');
    const week = planRecap(snap(), at)[0]!;
    expect(week).toMatchObject({ key: 'recap:week:2026-12-06', kind: 'recap', to: 'Report', when: { type: 'once', at: atMin('2026-12-06', 1200) } });
    expect(week.params).toEqual({ key: 'week:2026-12-06' });
  });
  it('LEARN-Report-41 on Sunday at 20:01 the weekly recap is asked for next Sunday at 20:00', () => {
    const at = useTestClock('2026-12-06T20:01');
    const week = planRecap(snap(), at)[0]!;
    expect(week).toMatchObject({ key: 'recap:week:2026-12-13', when: { type: 'once', at: atMin('2026-12-13', 1200) } });
  });
  it('LEARN-Report-42 on 31 Dec at 10:00 the monthly recap is asked for 1 Jan at 9:00 and opens the December snapshot', () => {
    const at = useTestClock('2026-12-31T10:00');
    const month = planRecap(snap(1200, 540), at)[1]!;
    expect(month).toMatchObject({ key: 'recap:month:2027-01-01', kind: 'recap', when: { type: 'once', at: atMin('2027-01-01', 540) } });
    expect(month.params).toEqual({ key: 'month:2026-12-31' });
  });
  it('LEARN-Report-43 in Los Angeles a weekly time of 02:30 on the spring forward Sunday rings at 03:30 local', () => {
    const tz = 'America/Los_Angeles';
    const at = useTestClock('2027-03-13T12:00', tz);
    const week = planRecap(snap(150), at)[0]!;
    expect(week.key).toBe('recap:week:2027-03-14');
    const [t] = toTriggers([week], { at, tz, deviceTz: tz, quiet: { on: false, from: 1320, to: 360 }, briefOn: false, exact: false, showOnLock: false });
    expect(t).toBeDefined();
    expect(localParts(t!.at, tz)).toBe('2027-03-14 03:30');
  });
});

describe('recap pings and the engine', () => {
  beforeEach(() => {
    freshNotify();
    useRecap.setState({ ...recapEmpty(), firstRunAt: 1 });
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('LEARN-Report-44 switching the recap ping off leaves no recap key in the ledger or the OS', async () => {
    // Friday 15 Jan 2027: the weekly recap is Sunday, the monthly one is 1 Feb.
    expect(NOW).toBe(Date.UTC(2027, 0, 15, 8));
    await reconcile();
    const recapIds = () => [...os.scheduled.keys()].filter((k) => k.includes('recap:'));
    expect(recapIds().sort()).toEqual(['lokin:recap:month:2027-02-01', 'lokin:recap:week:2027-01-17']);
    expect(Object.keys(useLedger.getState().rows).filter((k) => k.includes('recap:'))).toHaveLength(2);
    usePings.getState().setRow('recap', false);
    await reconcile();
    expect(recapIds()).toEqual([]);
    expect(Object.keys(useLedger.getState().rows).filter((k) => k.includes('recap:'))).toEqual([]);
  });
});
