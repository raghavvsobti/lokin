import { fireEvent } from '@testing-library/react-native';

import { ScrollLockCard } from '@/features/scrolllock/ScrollLockCard';
import { empty, useScrollLock } from '@/features/scrolllock/store';

import { act, renderScreen, screen } from '../render';

const mockPhone = { can: true, granted: false, json: '' as string, pushed: [] as unknown[], opened: [] as string[], tests: [] as string[], canTest: true, canOff: true };
jest.mock('@/features/scrolllock/phone', () => {
  const logic = jest.requireActual('@/features/scrolllock/logic');
  return {
    canLock: () => mockPhone.can,
    serviceOn: () => mockPhone.granted,
    serviceOff: () => { if (mockPhone.canOff) mockPhone.granted = false; return mockPhone.canOff; },
    counts: (day: string) => logic.readCounts(mockPhone.json, day),
    push: (s: unknown) => { mockPhone.pushed.push(s); },
    openAccessibility: async () => { mockPhone.opened.push('accessibility'); },
    openAppInfo: async () => { mockPhone.opened.push('info'); },
    startScrollLock: () => undefined,
    canTest: () => mockPhone.canTest,
    testAction: (a: string) => { mockPhone.tests.push(a); if (a === 'streak0') mockPhone.json = JSON.stringify({ ...JSON.parse(mockPhone.json || '{}'), streak: 0 }); },
  };
});

const IG = 'com.instagram.android';
const YT = 'com.google.android.youtube';
const today = () => new Date().toLocaleDateString('en-CA');
const counted = (ig: number, yt: number) => JSON.stringify({ day: today(), days: { [today()]: { [IG]: ig, [YT]: yt } } });

beforeEach(() => {
  useScrollLock.setState(empty());
  Object.assign(mockPhone, { can: true, granted: false, json: '', pushed: [], opened: [] });
});

describe('SCROLL-Card scroll lock on the Screen time page', () => {
  it('SCROLL-Card-01 a build without the module says a newer app is needed and offers nothing to press', async () => {
    mockPhone.can = false;
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText(/needs the newest Betterish for Android/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Turn on Scroll lock' })).toBeNull();
  });

  it('SCROLL-Card-02 turning it on saves it, tells the service, and walks through the one phone setting', async () => {
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Turn on Scroll lock' })); });
    expect(useScrollLock.getState().on).toBe(true);
    expect(mockPhone.pushed[0]).toEqual(expect.objectContaining({ on: true, limit: 30 }));
    expect(screen.getByTestId('scroll-setup')).toBeTruthy();
    expect(screen.getByText(/Allow restricted settings/)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Open Accessibility' })); });
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Open App info' })); });
    expect(mockPhone.opened).toEqual(['accessibility', 'info']);
    expect(screen.queryByTestId('scroll-today')).toBeNull();
  });

  it('SCROLL-Card-03 once the phone setting is on it shows today against the limit and where it went', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    mockPhone.json = counted(12, 5);
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText('17')).toBeTruthy();
    expect(screen.getByText('of 30 today')).toBeTruthy();
    expect(screen.getByText('13 left today')).toBeTruthy();
    expect(screen.getByText('12 Reels, 5 Shorts')).toBeTruthy();
    expect(screen.queryByTestId('scroll-setup')).toBeNull();
  });

  it('SCROLL-Card-04 a spent day says so and never shows more than the limit', async () => {
    useScrollLock.setState({ ...empty(), on: true, limit: 20 });
    mockPhone.granted = true;
    mockPhone.json = counted(15, 9);
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText('20')).toBeTruthy();
    expect(screen.getByText('Spent for today. Opens again tomorrow.')).toBeTruthy();
  });

  it('SCROLL-Card-05 the limit can be a preset or a typed number, and a bad number is refused', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Strict' })); });
    await act(async () => { fireEvent.press(screen.getByText('50')); });
    expect(useScrollLock.getState().limit).toBe(50);
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Your own limit'), '0'); });
    expect(screen.getByText('A whole number from 1 to 500.')).toBeTruthy();
    await act(async () => { fireEvent.changeText(screen.getByLabelText('Your own limit'), '45'); });
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Set' })); });
    expect(useScrollLock.getState().limit).toBe(45);
  });

  it('SCROLL-Card-06 feeds, the on-screen count and the lock itself each have a switch', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Strict' })); });
    await act(async () => { fireEvent.press(screen.getByText('YouTube Shorts')); });
    expect(useScrollLock.getState().feeds.youtube).toBe(false);
    await act(async () => { fireEvent.press(screen.getByText('Show the flame and the count while I scroll')); });
    expect(useScrollLock.getState().counter).toBe(false);
    await act(async () => { fireEvent.press(screen.getByText('Off stops the counting and the limit.')); });
    expect(useScrollLock.getState().on).toBe(false);
    expect(screen.getByRole('button', { name: 'Turn on Scroll lock' })).toBeTruthy();
  });

  it('SCROLL-Card-07 the flame burns down with the count and is out on a spent day', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    mockPhone.json = counted(2, 1);
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByTestId('mascot-blazing')).toBeTruthy();
    expect(screen.getByText('Blazing')).toBeTruthy();
  });

  it('SCROLL-Card-10 the flame is out on a spent day', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    mockPhone.json = counted(20, 12);
    await renderScreen(<ScrollLockCard />);
    expect(screen.getAllByTestId('mascot-asleep').length).toBeGreaterThan(0);
    expect(screen.getByText('Burnt out')).toBeTruthy();
  });

  it('SCROLL-Card-08 strict, medium and easy can be picked, each saying what it does', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Strict' })); });
    expect(screen.getByTestId('scroll-mode-line').props.children).toMatch(/stays shut until tomorrow/);
    await act(async () => { fireEvent.press(screen.getByText('Medium')); });
    expect(useScrollLock.getState().mode).toBe('medium');
    expect(screen.getByTestId('scroll-mode-line').props.children).toMatch(/wait a minute/);
    await act(async () => { fireEvent.press(screen.getByText('Easy')); });
    expect(useScrollLock.getState().mode).toBe('easy');
    expect(screen.getByTestId('scroll-mode-line').props.children).toMatch(/3 more, every other time/);
  });

  it('SCROLL-Card-09 friends\' Reels and the Shorts ask each have a switch, and extras show on the card', async () => {
    useScrollLock.setState({ ...empty(), on: true, mode: 'easy' });
    mockPhone.granted = true;
    mockPhone.json = JSON.stringify({ day: today(), bonus: 3, trapped: true, days: { [today()]: { [IG]: 31 } } });
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText('Easy mode gave 3 extra today.')).toBeTruthy();
    expect(screen.getByText(/look-up turned into scrolling/)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Easy' })); });
    await act(async () => { fireEvent.press(screen.getByText('Let Reels from friends through')); });
    expect(useScrollLock.getState().shared).toBe(false);
    await act(async () => { fireEvent.press(screen.getByText('Ask when I open Shorts')); });
    expect(useScrollLock.getState().lookup).toBe(false);
  });

  it('SCROLL-Card-11 the streak leads the card, with what today cost under it', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    mockPhone.json = JSON.stringify({ day: today(), secs: 545, visits: 4, streak: 5, days: { [today()]: { [IG]: 12 } } });
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText('5 day streak')).toBeTruthy();
    expect(screen.getByText('What it cost: 12 videos, 9 min, 4 visits.')).toBeTruthy();
  });

  it('SCROLL-Card-12 a burnt streak says so, and breathers and the fade each have a switch', async () => {
    useScrollLock.setState({ ...empty(), on: true, mode: 'medium' });
    mockPhone.granted = true;
    mockPhone.json = JSON.stringify({ day: today(), streak: 0, bonus: 1, days: { [today()]: { [IG]: 31 } } });
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText('Streak burnt')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Medium' })); });
    expect(screen.getByText('Extra videos burn your streak.')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText('Breathers')); });
    expect(useScrollLock.getState().bumps).toBe(false);
    await act(async () => { fireEvent.press(screen.getByText('Fade the screen')); });
    expect(useScrollLock.getState().dim).toBe(false);
  });

  it('SCROLL-Card-17 the flame over a Reel can open Flick, and that can be switched off', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    expect(empty().ai).toBe(true);
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Strict' })); });
    await act(async () => { fireEvent.press(screen.getByText('Tap the flame for Flick')); });
    expect(useScrollLock.getState().ai).toBe(false);
  });

  it('SCROLL-Card-13 the testing buttons set the streak to 0, start a new one and reset today', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    mockPhone.tests = [];
    mockPhone.json = JSON.stringify({ day: today(), streak: 5, enters: 14, swipes: 9, visits: 3, days: { [today()]: { [IG]: 12 } } });
    await renderScreen(<ScrollLockCard />);
    expect(screen.getByText('5 day streak')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Strict' })); });
    expect(screen.getByTestId('scroll-seen').props.children).toBe('Seen today: player found 14 times, 9 swipes, 3 visits. Streak 5.');
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Set streak to 0' })); });
    expect(screen.getByText('Streak burnt')).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Start a new streak' })); });
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Reset today’s count' })); });
    expect(mockPhone.tests).toEqual(['streak0', 'streakNew', 'today']);
  });

  it('SCROLL-Card-14 a build from before the testing actions shows no testing buttons', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    mockPhone.canTest = false;
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Limit and settings: 30 a day, Strict' })); });
    expect(screen.queryByTestId('scroll-testing')).toBeNull();
    mockPhone.canTest = true;
  });

  it('SCROLL-Card-15 the access switch turns the permission off in the app, and on through the phone settings', async () => {
    useScrollLock.setState({ ...empty(), on: true });
    mockPhone.granted = true;
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByText('Accessibility access')); });
    expect(mockPhone.granted).toBe(false);
    expect(mockPhone.opened).toEqual([]);
    expect(screen.getByText(/not counted or capped/)).toBeTruthy();
    expect(useScrollLock.getState().on).toBe(true);
    await act(async () => { fireEvent.press(screen.getByText('Accessibility access')); });
    expect(mockPhone.opened).toEqual(['accessibility']);
  });

  it('SCROLL-Card-16 when the app cannot turn it off itself, the phone settings open, and the switch stays on', async () => {
    useScrollLock.setState({ ...empty(), on: false });
    mockPhone.granted = true;
    mockPhone.canOff = false;
    await renderScreen(<ScrollLockCard />);
    await act(async () => { fireEvent.press(screen.getByText('Accessibility access')); });
    expect(mockPhone.opened).toEqual(['accessibility']);
    expect(screen.getByText(/Bank apps can refuse/)).toBeTruthy();
    mockPhone.canOff = true;
  });
});
