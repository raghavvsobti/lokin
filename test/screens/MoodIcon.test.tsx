import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/shell/selectors';
import '@/features/kids/selectors';
import '@/features/kids/store';
import '@/features/pending-stats';
import { Platform } from 'react-native';

import Settings from '@/app/Settings';
import Streak from '@/app/Streak';
import { moodIcon } from '@/features/nudges/icon';
import { useNudges } from '@/features/nudges/store';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { fireEvent, renderScreen, screen } from '../render';

const mockNative = { setIconMood: jest.fn(() => true), iconMood: jest.fn(() => 'default') };
jest.mock('../../modules/betterish-focus/src', () => ({ get BetterishFocus() { return mockNative; } }));

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
});
afterEach(() => { moodIcon.enabled = false; jest.restoreAllMocks(); });

describe('Mood app icon row', () => {
  it('ICON-20 with the feature on, Android shows the row with its words, starts off and flips the switch', async () => {
    moodIcon.enabled = true;
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderScreen(<Settings />);
    expect(screen.getByText('Mood app icon')).toBeTruthy();
    expect(screen.getByText("Your home screen icon shows the flame's mood. Some phones close Betterish or move the icon when it changes.")).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Mood app icon, off' })).toBeTruthy();
    expect(useNudges.getState().iconOn).toBe(false);
    await fireEvent.press(screen.getByRole('switch', { name: 'Mood app icon, off' }));
    expect(useNudges.getState().iconOn).toBe(true);
    expect(screen.getByRole('switch', { name: 'Mood app icon, on' })).toBeTruthy();
    // Flipping the switch alone never touches the phone: only the background does.
    expect(mockNative.setIconMood).not.toHaveBeenCalled();
  });

  it('ICON-37 in this build the feature is off, so the row is hidden even on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderScreen(<Settings />);
    expect(screen.queryByText('Mood app icon')).toBeNull();
  });

  it('ICON-21 on iPhone the row is not there', async () => {
    moodIcon.enabled = true;
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderScreen(<Settings />);
    expect(screen.queryByText('Mood app icon')).toBeNull();
  });
});

describe('The flame character on screens', () => {
  it('FLAME-30 the Streak screen shows the flame with its mood', async () => {
    const { useHabits } = require('@/features/habits/store') as typeof import('@/features/habits/store');
    const { makeHabit } = require('@/features/habits/__tests__/helpers') as typeof import('@/features/habits/__tests__/helpers');
    useHabits.setState({ habits: [makeHabit({ id: 'gym', name: 'Gym' })] } as never);
    await renderScreen(<Streak />);
    expect(screen.getByLabelText(/^Flick, (blazing|warm|shivering|asleep)$/)).toBeTruthy();
  });
});
