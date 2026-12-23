import '@/features';
import { AppState, Platform } from 'react-native';

import Brain from '@/app/brain';
import ScreenTime from '@/app/ScreenTime';
import { empty, useScreenTime } from '@/features/screentime/store';
import { registry } from '@/lib/registry';
import { addDays, dayKey } from '@/lib/time';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

const mockNative = {
  hasAccess: jest.fn(() => true),
  openAccessSettings: jest.fn(async () => true),
  usageBetween: jest.fn(async (start: number) => (start >= new Date(2026, 11, 11).getTime() ? mockToday : mockYest)),
};
jest.mock('../../modules/betterish-usage/src', () => ({ get BetterishUsage() { return mockNative; } }));

const app = (pkg: string, label: string, category: string, min: number, opens = 3, self = false) => ({ pkg, label, category, ms: min * 60000, opens, self });
const mockToday = [app('com.google.android.youtube', 'YouTube', 'Video', 62, 9), app('com.whatsapp', 'WhatsApp', 'Social', 41, 30), app('app.lokin', 'Betterish', 'Other', 12, 4, true)];
const mockYest = [app('com.google.android.youtube', 'YouTube', 'Video', 100), app('com.whatsapp', 'WhatsApp', 'Social', 28)];

let os: string;
beforeEach(() => {
  useTestClock('2026-12-11T16:30');
  registry.resetAll();
  useScreenTime.setState(empty());
  os = Platform.OS; (Platform as { OS: string }).OS = 'android';
  mockNative.hasAccess.mockReturnValue(true);
  jest.clearAllMocks();
});
afterEach(() => { (Platform as { OS: string }).OS = os; });

describe('Screen time, live', () => {
  it('LEARN-ScreenTime-34 without access it explains the one switch and the button opens Usage access', async () => {
    mockNative.hasAccess.mockReturnValue(false);
    await renderScreen(<ScreenTime />);
    expect(screen.getByText('One switch, then the numbers')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Turn on Usage access')); });
    expect(mockNative.openAccessSettings).toHaveBeenCalledTimes(1);
    expect(mockNative.usageBetween).not.toHaveBeenCalled();
  });

  it('LEARN-ScreenTime-35 with access: today total without Betterish itself, the line against yesterday, apps by time', async () => {
    await renderScreen(<ScreenTime />);
    expect(await screen.findByText('1h 43m')).toBeTruthy();
    expect(screen.getByText('25m less than yesterday. Big W.')).toBeTruthy();
    expect(screen.getByText('Most of it: YouTube, 1h 2m.')).toBeTruthy();
    expect(screen.getByText('YouTube')).toBeTruthy();
    expect(screen.queryByText('Betterish')).toBeNull();
    const days = new Set(useScreenTime.getState().usage.map((r) => r.day));
    expect(days).toEqual(new Set([dayKey(), addDays(dayKey(), -1)]));
  });

  it('LEARN-ScreenTime-36 Kinds groups time by kind of app', async () => {
    await renderScreen(<ScreenTime />);
    await screen.findByText('1h 43m');
    await act(async () => { fireEvent.press(screen.getByText('Kinds')); });
    expect(screen.getByText('Video')).toBeTruthy();
    expect(screen.getByText('Social')).toBeTruthy();
  });

  it('LEARN-ScreenTime-37 Add a limit: Video, 60 minutes reads 2m over and says so in red', async () => {
    await renderScreen(<ScreenTime />);
    await screen.findByText('1h 43m');
    await act(async () => { fireEvent.press(screen.getByText('Add a limit')); });
    await act(async () => { fireEvent.press(screen.getByText('60')); });
    await act(async () => { fireEvent.press(screen.getByText('Save')); });
    expect(useScreenTime.getState().limits.filter((l) => l.deletedAt === null).map((l) => [l.pkg, l.minutes])).toEqual([['Video', 60]]);
    expect(screen.getByText('2m over')).toBeTruthy();
    expect(screen.getByText('Over a limit. Phone down, touch grass.')).toBeTruthy();
  });

  it('LEARN-ScreenTime-38 coming back from settings reads again; Brain then shows the total', async () => {
    mockNative.hasAccess.mockReturnValue(false);
    const listeners: ((s: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_e: string, fn: (s: string) => void) => { listeners.push(fn); return { remove: () => undefined }; }) as never);
    await renderScreen(<ScreenTime />);
    mockNative.hasAccess.mockReturnValue(true);
    await act(async () => { for (const l of listeners) l('active'); });
    expect(await screen.findByText('1h 43m')).toBeTruthy();
    await renderScreen(<Brain />);
    expect(screen.getByText('1h 43m')).toBeTruthy();
  });
});
