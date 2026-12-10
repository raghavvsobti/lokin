import { AppState } from 'react-native';

import { blankMed, useMedicine } from '@/features/medicine/store';
import '@/features/medicine/planners';
import { reconcile, startNotify, usePings } from '@/lib/notify';
import { os } from '@/lib/__tests__/notify/helpers/fakeOs';
import { freshNotify } from '@/lib/__tests__/notify/helpers/setup';
import { registry } from '@/lib/registry';

jest.mock('expo-notifications', () => require('@/lib/__tests__/notify/helpers/fakeOs').notificationsMock);

const medIds = () => [...os.scheduled.keys()].filter((k) => k.includes('medicine')).sort();

beforeEach(() => {
  freshNotify();
  registry.resetAll();
  usePings.getState().setRow('medicine', true);
});
afterEach(() => jest.restoreAllMocks());

describe('Medicine reminders in the OS', () => {
  it('GLOW-MedAdd-09 an edit that removes 20:00 cancels the old ids and leaves one', async () => {
    const m = useMedicine.getState().save({ ...blankMed(), name: 'Metformin', remindTimes: [480, 1200] });
    await reconcile();
    expect(medIds()).toHaveLength(2);
    const before = medIds();
    useMedicine.getState().save({ ...blankMed(), id: m.id, name: 'Metformin', remindTimes: [480] });
    await reconcile();
    const after = medIds();
    expect(after).toHaveLength(1);
    expect(after[0]).toBe(before.find((k) => k.endsWith(':480')));
    expect(os.cancelCalls.some((k) => k.endsWith(':1200'))).toBe(true);
    expect(after.some((k) => k.endsWith(':1200'))).toBe(false);
  });

  it('GLOW-MedAdd-12 when the app resumes, a reminder missing from the OS is scheduled again', async () => {
    useMedicine.getState().save({ ...blankMed(), name: 'Metformin', remindTimes: [480, 1200] });
    const handlers: ((s: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((type: string, h: (s: string) => void) => {
      if (type === 'change') handlers.push(h);
      return { remove: () => undefined };
    }) as never);
    const stop = startNotify();
    await new Promise((r) => setTimeout(r, 0));
    await reconcile();
    const all = medIds();
    expect(all).toHaveLength(2);
    const lost = all[0];
    os.scheduled.delete(lost);
    expect(medIds()).toHaveLength(1);
    expect(handlers.length).toBeGreaterThan(0);
    handlers.forEach((h) => h('active'));
    await new Promise((r) => setTimeout(r, 20));
    expect(medIds()).toEqual(all);
    stop();
  });
});
