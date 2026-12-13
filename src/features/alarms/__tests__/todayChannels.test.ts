/* A fresh module registry per file, so the engine has not created its channels yet. */
import { newAlarm, useAlarms, type Alarm } from '@/features/alarms/store';
import { planAlarms } from '@/features/alarms/planners';
import { reconcile, registerPlanner } from '@/lib/notify';
import { resetPlanners } from '@/lib/notify/engine';
import { create } from '@/lib/record';
import { freshNotify } from '../../../lib/__tests__/notify/helpers/setup';

jest.mock('expo-notifications', () => require('../../../lib/__tests__/notify/helpers/fakeOs').notificationsMock);

describe('alarm channels', () => {
  it('TODAY-Alarms-35 the seven channels (six plus Water) exist before the first schedule call', async () => {
    freshNotify();
    resetPlanners();
    registerPlanner('alarms', ['alarms'], (s, at) => planAlarms(s, at));
    useAlarms.setState({ alarms: [create<Alarm>(newAlarm({ label: 'Wake' }) as never)], legacyWish: null, legacyRecapMin: null });
    const n = jest.requireMock('expo-notifications') as { setNotificationChannelAsync: jest.Mock; scheduleNotificationAsync: jest.Mock };
    await reconcile();
    expect(n.setNotificationChannelAsync).toHaveBeenCalledTimes(7);
    expect(n.scheduleNotificationAsync).toHaveBeenCalled();
    const lastChannel = Math.max(...n.setNotificationChannelAsync.mock.invocationCallOrder);
    const firstSchedule = Math.min(...n.scheduleNotificationAsync.mock.invocationCallOrder);
    expect(lastChannel).toBeLessThan(firstSchedule);
  });
});
