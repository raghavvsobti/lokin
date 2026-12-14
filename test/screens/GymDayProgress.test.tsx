import '@/features';
import { useLocalSearchParams } from 'expo-router';

import GymDay from '@/app/GymDay';
import { planFrom, TEMPLATE, useGym } from '@/features/gym/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { renderScreen, screen } from '../render';

jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
  (useLocalSearchParams as jest.Mock).mockReturnValue({ day: '3' });
  useGym.getState().savePlan({ split: 'PPL', days: planFrom(TEMPLATE.PPL), defaultRestSec: 90, units: 'kg', alarmId: null });
});

describe('GymDay mid-workout', () => {
  it('GLOW-GymDay-30 an exercise with a set ticked says how many of its sets are done', async () => {
    useGym.getState().tickSet(3, 'bench-press', 0, { reps: 8, weightKg: 50 }, 90, 'next');
    useGym.getState().tickSet(3, 'bench-press', 1, { reps: 8, weightKg: 50 }, 90, 'next');
    await renderScreen(<GymDay />);
    expect(screen.getByText('2 of 3 done')).toBeTruthy();
    expect(screen.queryByText('0 of 3 done')).toBeNull();
  });
});
