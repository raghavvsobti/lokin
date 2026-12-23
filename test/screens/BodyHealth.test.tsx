import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
// Jest resolves as iOS, which has health.ios.ts. These tests drive the Android file.
jest.mock('@/features/glow/health', () => jest.requireActual('@/features/glow/health.native'));
import * as HC from 'react-native-health-connect';

import Body from '@/app/Body';
import { useGlow } from '@/features/glow/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const H = HC as unknown as Record<string, jest.Mock>;

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-13T12:00:00', 'Asia/Dubai');
  H.getSdkStatus.mockResolvedValue(3);
  H.requestPermission.mockResolvedValue([{ accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'SleepSession' }]);
  H.getGrantedPermissions.mockResolvedValue([{ accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'SleepSession' }]);
  H.aggregateRecord.mockResolvedValue({ COUNT_TOTAL: 6543 });
  H.readRecords.mockResolvedValue({ records: [{ startTime: '2026-12-12T19:00:00.000Z', endTime: '2026-12-13T02:30:00.000Z' }] });
});

describe('Recharge with Health Connect', () => {
  it('GLOW-Health-10 Connect asks for steps and sleep, then fills last night and today\'s steps', async () => {
    await renderScreen(<><Body /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Connect Health Connect'));
    expect(H.requestPermission).toHaveBeenCalledWith([{ accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'SleepSession' }]);
    await waitFor(() => expect(useGlow.getState().health).toMatchObject({ on: true }));
    const today = useGlow.getState().body.find((b) => b.day === '2026-12-13')!;
    expect(today).toMatchObject({ steps: 6543, sleepMin: 450, source: 'health-connect' });
    expect(await screen.findByText('7h 30m')).toBeTruthy();
    expect(screen.getByText('6,543')).toBeTruthy();
  });

  it('GLOW-Health-11 Health Connect missing sends you to the Play Store page', async () => {
    H.getSdkStatus.mockResolvedValue(1);
    await renderScreen(<><Body /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Connect Health Connect'));
    expect(await screen.findByText('Get Health Connect from the Play Store first.')).toBeTruthy();
    expect(useGlow.getState().health?.on).not.toBe(true);
  });

  it('GLOW-Health-12 permission refused leaves it off and says what to allow', async () => {
    H.requestPermission.mockResolvedValue([]);
    await renderScreen(<><Body /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Connect Health Connect'));
    expect(await screen.findByText('Allow Steps and Sleep for Betterish in Health Connect.')).toBeTruthy();
  });
});
