import { fireEvent, screen } from '@testing-library/react-native';

import '@/features';
import { SleepAsk } from '@/features/glow/SleepAsk';
import { guessSleep, isBedHabit, isWakeHabit, shouldAskSleep, sleepThanks } from '@/features/glow/sleepAsk';
import { useGlow } from '@/features/glow/store';
import { ToastHost } from '@/ui';

import { renderScreen } from '../render';

describe('asking about sleep on waking', () => {
  it('SLEEP-01 knows a wake-up habit and a bedtime habit by name', () => {
    for (const n of ['Wake up', 'woke up early', 'Rise', 'Get up', 'Out of bed']) expect(isWakeHabit(n)).toBe(true);
    for (const n of ['Gym', 'Awaken the mind', 'Sunrise walk', 'Night prep']) expect(isWakeHabit(n)).toBe(false);
    expect(isBedHabit('Sleep')).toBe(true);
    expect(isBedHabit('Bedtime')).toBe(true);
    expect(isBedHabit('Wake up, out of bed')).toBe(false);
  });

  it('SLEEP-02 asks only for a wake-up tick today with no night logged', () => {
    const base = { name: 'Wake up', on: true, isToday: true, loggedMin: null };
    expect(shouldAskSleep(base)).toBe(true);
    expect(shouldAskSleep({ ...base, on: false })).toBe(false);
    expect(shouldAskSleep({ ...base, isToday: false })).toBe(false);
    expect(shouldAskSleep({ ...base, loggedMin: 420 })).toBe(false);
    expect(shouldAskSleep({ ...base, name: 'Gym' })).toBe(false);
  });

  it('SLEEP-03 guesses from bedtime to now, else the usual night, on a quarter hour and within 3 to 12 hours', () => {
    expect(guessSleep({ nowMin: 7 * 60 + 20, bedMin: 23 * 60, lastMin: null })).toBe(495);
    expect(guessSleep({ nowMin: 7 * 60, bedMin: null, lastMin: 400 })).toBe(405);
    expect(guessSleep({ nowMin: 7 * 60, bedMin: null, lastMin: null })).toBe(450);
    // A bedtime that would mean a 20 hour night is ignored.
    expect(guessSleep({ nowMin: 19 * 60, bedMin: 23 * 60, lastMin: 420 })).toBe(420);
  });

  it('SLEEP-04 saving writes last night with how it felt, and Undo clears it', async () => {
    const onClose = jest.fn();
    await renderScreen(<><SleepAsk open day="2026-12-16" guess={450} onClose={onClose} /><ToastHost /></>);
    expect(screen.getByText('How did you sleep?')).toBeTruthy();
    expect(screen.getByText('7h 30m')).toBeTruthy();
    await fireEvent.press(screen.getByText('+ 15m'));
    await fireEvent.press(screen.getByText('Great'));
    await fireEvent.press(screen.getByText('Save sleep'));
    const row = useGlow.getState().body.find((b) => b.day === '2026-12-16');
    expect(row).toMatchObject({ sleepMin: 465, sleepFeel: 'Great', source: 'manual' });
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByText(sleepThanks(465))).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useGlow.getState().body.find((b) => b.day === '2026-12-16')?.sleepMin ?? null).toBeNull();
  });

  it('SLEEP-05 "Not now" saves nothing', async () => {
    const onClose = jest.fn();
    await renderScreen(<SleepAsk open day="2026-12-17" guess={450} onClose={onClose} />);
    await fireEvent.press(screen.getByText('Not now'));
    expect(useGlow.getState().body.find((b) => b.day === '2026-12-17')).toBeUndefined();
    expect(onClose).toHaveBeenCalled();
  });
});
