import { registerPlanner, reconcile, usePings, type PingRequest } from '../notify';
import { resetPlanners } from '../notify/engine';
import { migratePings } from '../notify/pings';
import { os } from './notify/helpers/fakeOs';
import { freshNotify } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);

const req = (kind: PingRequest['kind'], n: number): PingRequest => ({ key: `${kind}:${n}`, kind, ownerId: String(n), when: { type: 'daily', min: 480 + n }, title: kind, body: 'x', to: 'Main' });

beforeEach(() => {
  freshNotify();
  resetPlanners();
});

describe('Pings switches reach the engine', () => {
  it('START-Pings-01 turning Water off cancels the water pings and keeps the sip pings', async () => {
    registerPlanner('t', [], () => [req('water', 1), req('water', 2), req('water', 3), req('sip', 1), req('sip', 2)]);
    await reconcile();
    expect(os.scheduled.size).toBe(5);
    usePings.getState().setRow('water', false);
    await reconcile('pings');
    expect([...os.scheduled.keys()].sort()).toEqual(['lokin:sip:1', 'lokin:sip:2']);
  });

  it('START-Pings-03 turning Water back on schedules the water pings again', async () => {
    registerPlanner('t', [], () => [req('water', 1)]);
    usePings.getState().setRow('water', false);
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    usePings.getState().setRow('water', true);
    await reconcile('pings');
    expect([...os.scheduled.keys()]).toEqual(['lokin:water:1']);
  });

  it('START-Pings-17 switching Refill off leaves gadget pings scheduled', async () => {
    usePings.getState().set({ briefOn: false });
    registerPlanner('t', [], () => [req('refill', 1), req('gadget', 1)]);
    usePings.getState().setRow('refill', false);
    await reconcile();
    expect([...os.scheduled.keys()]).toEqual(['lokin:gadget:1']);
  });

  it('START-Pings-15 an old Refill switch that was off turns off refill, gadget, car, home and vault', () => {
    const on = migratePings({ on: { refill: false } }).on;
    expect([on.refill, on.gadget, on.car, on.home, on.vault]).toEqual([false, false, false, false, false]);
  });

  it('START-Pings-16 an old Squad switch that was off turns off squad and calendar, and streak maps to habit', () => {
    const on = migratePings({ on: { squad: false, streak: true } }).on;
    expect([on.squad, on.calendar, on.habit]).toEqual([false, false, true]);
  });
});
