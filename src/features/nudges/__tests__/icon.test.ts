import '@/features';
import { Platform } from 'react-native';

import { useTestClock } from '../../../../test/clock';
import { useHabits } from '@/features/habits/store';
import { makeHabit, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { registry } from '@/lib/registry';

const mockNative = { setIconMood: jest.fn(() => true), iconMood: jest.fn(() => 'default') };
jest.mock('../../../../modules/betterish-focus/src', () => ({ get BetterishFocus() { return mockNative; } }));
jest.mock('expo-quick-actions', () => ({ setItems: jest.fn(async () => undefined), initial: null, addListener: jest.fn() }));

import { applyIcon, BACKGROUND_MS, iconSupported, MAX_SWITCHES, moodIcon, nextIcon, onIconAppState, resetIconTimer, type IconState } from '../icon';
import { useNudges } from '../store';

const TZ = 'Asia/Dubai';
const off: IconState = { iconOn: false, iconPick: 'default', iconDay: '', iconSwitches: 0 };
const on: IconState = { ...off, iconOn: true };

describe('nextIcon', () => {
  it('ICON-01 the switch is off by default and nothing changes', () => {
    expect(useNudges.getState().iconOn).toBe(false);
    expect(nextIcon(off, 'blazing', '2026-12-10')).toBeNull();
  });
  it('ICON-02 on, a changed mood sets that icon and counts', () => {
    expect(nextIcon(on, 'shivering', '2026-12-10')).toEqual({ pick: 'shivering', counted: true });
  });
  it('ICON-03 the same mood changes nothing', () => {
    expect(nextIcon({ ...on, iconPick: 'warm' }, 'warm', '2026-12-10')).toBeNull();
  });
  it('ICON-04 at most 1 switch a day, and a new day starts again', () => {
    expect(MAX_SWITCHES).toBe(1);
    const full: IconState = { ...on, iconPick: 'warm', iconDay: '2026-12-10', iconSwitches: MAX_SWITCHES };
    expect(nextIcon(full, 'blazing', '2026-12-10')).toBeNull();
    expect(nextIcon({ ...full, iconSwitches: MAX_SWITCHES - 1 }, 'blazing', '2026-12-10')).toEqual({ pick: 'blazing', counted: true });
    expect(nextIcon(full, 'blazing', '2026-12-11')).toEqual({ pick: 'blazing', counted: true });
  });
  it('ICON-05 switched off after a mood icon, the plain icon comes back once and is not counted', () => {
    expect(nextIcon({ ...off, iconPick: 'asleep' }, 'warm', '2026-12-10')).toEqual({ pick: 'default', counted: false });
  });
});

describe('applyIcon', () => {
  beforeEach(() => {
    moodIcon.enabled = true;
    resetIconTimer();
    registry.resetAll();
    mockNative.setIconMood.mockReset().mockReturnValue(true);
    mockNative.iconMood.mockReset().mockReturnValue('default');
    jest.replaceProperty(Platform, 'OS', 'android');
    useTestClock(`${TODAY}T10:00`, TZ);
    useHabits.setState({ habits: [makeHabit({ id: 'gym', name: 'Gym', time: 7 * 60, end: 8 * 60 })], ticks: [tickOn('gym', TODAY), tickOn('gym', '2026-12-09')] } as never);
  });
  afterEach(() => { moodIcon.enabled = false; jest.restoreAllMocks(); });

  it('ICON-10 off by default: the phone is never touched', () => {
    expect(applyIcon()).toBe(false);
    expect(mockNative.setIconMood).not.toHaveBeenCalled();
  });

  it('ICON-11 on and lit: sets blazing, counts it, and a second call with the same mood does nothing', () => {
    useNudges.getState().setIconOn(true);
    expect(applyIcon()).toBe(true);
    expect(mockNative.setIconMood).toHaveBeenCalledWith('blazing');
    expect(useNudges.getState()).toMatchObject({ iconPick: 'blazing', iconSwitches: 1, iconDay: TODAY });
    mockNative.iconMood.mockReturnValue('blazing');
    expect(applyIcon()).toBe(false);
    expect(mockNative.setIconMood).toHaveBeenCalledTimes(1);
  });

  it('ICON-12 the phone is the truth: a stale saved pick does not stop a needed change', () => {
    useNudges.getState().setIconOn(true);
    useNudges.setState({ iconPick: 'blazing' });
    mockNative.iconMood.mockReturnValue('default');
    expect(applyIcon()).toBe(true);
  });

  it('ICON-13 a second change in a day is refused', () => {
    useNudges.setState({ iconOn: true, iconDay: TODAY, iconSwitches: 1, iconPick: 'warm' });
    expect(applyIcon()).toBe(false);
  });

  it('ICON-14 a native module that fails leaves the count alone', () => {
    useNudges.getState().setIconOn(true);
    mockNative.setIconMood.mockReturnValueOnce(false as never);
    expect(applyIcon()).toBe(false);
    expect(useNudges.getState().iconSwitches).toBe(0);
  });

  it('ICON-15 never on iPhone or the web', () => {
    useNudges.getState().setIconOn(true);
    jest.replaceProperty(Platform, 'OS', 'ios');
    expect(iconSupported()).toBe(false);
    expect(applyIcon()).toBe(false);
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(applyIcon()).toBe(false);
    expect(mockNative.setIconMood).not.toHaveBeenCalled();
  });
});

describe('when the icon may change', () => {
  beforeEach(() => {
    moodIcon.enabled = true;
    resetIconTimer();
    jest.useFakeTimers();
    registry.resetAll();
    mockNative.setIconMood.mockReset().mockReturnValue(true);
    mockNative.iconMood.mockReset().mockReturnValue('default');
    jest.replaceProperty(Platform, 'OS', 'android');
    useTestClock(`${TODAY}T10:00`, TZ);
    useHabits.setState({ habits: [makeHabit({ id: 'gym', name: 'Gym', time: 7 * 60, end: 8 * 60 })], ticks: [tickOn('gym', TODAY), tickOn('gym', '2026-12-09')] } as never);
    useNudges.getState().setIconOn(true);
  });
  afterEach(() => { moodIcon.enabled = false; resetIconTimer(); jest.useRealTimers(); jest.restoreAllMocks(); });

  it('ICON-30 the icon waits until the app has stayed in the background for 5 seconds', () => {
    onIconAppState('background');
    jest.advanceTimersByTime(BACKGROUND_MS - 1);
    expect(mockNative.setIconMood).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(mockNative.setIconMood).toHaveBeenCalledWith('blazing');
  });

  it('ICON-31 coming back before 5 seconds keeps the icon as it was (a picker, the share sheet or a permission box)', () => {
    onIconAppState('background');
    jest.advanceTimersByTime(BACKGROUND_MS - 100);
    onIconAppState('active');
    jest.advanceTimersByTime(BACKGROUND_MS * 2);
    expect(mockNative.setIconMood).not.toHaveBeenCalled();
  });

  it('ICON-32 two launcher entries switched on are put right at once, even after the day\'s one change', () => {
    useNudges.setState({ iconDay: TODAY, iconSwitches: MAX_SWITCHES, iconPick: 'warm' });
    mockNative.iconMood.mockReturnValue('default,warm');
    expect(applyIcon()).toBe(true);
    expect(mockNative.setIconMood).toHaveBeenCalledWith('blazing');
    // Repairing is not a mood change: it is not counted.
    expect(useNudges.getState().iconSwitches).toBe(MAX_SWITCHES);
    mockNative.iconMood.mockReturnValue('');
    mockNative.setIconMood.mockClear();
    expect(applyIcon()).toBe(true);
    expect(mockNative.setIconMood).toHaveBeenCalledWith('blazing');
  });

  it('ICON-33 with the switch off, two entries are repaired to the plain icon', () => {
    useNudges.getState().setIconOn(false);
    mockNative.iconMood.mockReturnValue('warm,asleep');
    expect(applyIcon()).toBe(true);
    expect(mockNative.setIconMood).toHaveBeenCalledWith('default');
  });

  it('ICON-34 the whole feature is off in this build: nothing is touched and no row is drawn', () => {
    moodIcon.enabled = false;
    expect(iconSupported()).toBe(false);
    onIconAppState('background');
    jest.advanceTimersByTime(BACKGROUND_MS * 2);
    expect(applyIcon()).toBe(false);
    expect(mockNative.setIconMood).not.toHaveBeenCalled();
  });
});

describe('the launcher stays one entry', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('node:path') as typeof import('node:path');
  const root = path.join(__dirname, '..', '..', '..', '..');

  it('ICON-35 the crash log workflow fails unless exactly one launcher activity is installed, and prints LAUNCHER COUNT 1', () => {
    const flow = fs.readFileSync(path.join(root, '.github', 'workflows', 'crashlog.yml'), 'utf8');
    expect(flow).toContain('scripts/launcher-count.sh app.lokin');
    const script = fs.readFileSync(path.join(root, 'scripts', 'launcher-count.sh'), 'utf8');
    expect(script).toContain('adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER');
    expect(script).toContain('LAUNCHER COUNT 1');
    expect(script).toMatch(/exit 1/);
  });

  it('ICON-36 the plugin leaves the manifest alone: it is not listed and it changes nothing', () => {
    const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')) as { expo: { plugins: unknown[] } };
    expect(JSON.stringify(app.expo.plugins)).not.toContain('withMoodIcons');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const plugin = require('../../../../plugins/withMoodIcons') as (c: object) => object;
    const config = { name: 'x' };
    expect(plugin(config)).toBe(config);
  });
});
