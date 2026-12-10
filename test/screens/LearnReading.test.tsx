import type React from 'react';
import Reading from '@/app/Reading';
import { useReading, empty as readingEmpty } from '@/features/reading/store';
import { formatDay } from '@/lib/format';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

beforeEach(async () => {
  await registry.whenHydrated();
  useReading.setState(readingEmpty());
  jest.clearAllMocks();
  useTestClock('2026-12-10T10:00');
});

describe('Reading', () => {
  it('LEARN-Reading-08b the pace line counts days left forward, never a negative number', async () => {
    useReading.getState().addBook({ title: 'Born to Run', pages: 100, finishByDay: '2026-12-20', nudgeMin: null });
    await renderScreen(<Reading />);
    expect(screen.getByText('10 pages a day to finish in 10 days')).toBeTruthy();
    expect(screen.queryByText(/-\d+ day/)).toBeNull();
  });
  it('LEARN-Reading-12b a finished book shows a readable date, not a raw day key', async () => {
    const b = useReading.getState().addBook({ title: 'Born to Run', pages: 100, finishByDay: null, nudgeMin: null });
    useReading.getState().finish(b.id);
    await renderScreen(<Reading />);
    expect(screen.queryByText('2026-12-10')).toBeNull();
    expect(screen.getByText(formatDay('2026-12-10', 'short'))).toBeTruthy();
  });
  it('LEARN-Reading-13b tapping a Next up book asks before it swaps the current one', async () => {
    useReading.getState().addBook({ title: 'First', pages: 100, finishByDay: null, nudgeMin: null });
    useReading.getState().addBook({ title: 'Second', pages: 100, finishByDay: null, nudgeMin: null });
    await renderScreen(<Reading />);
    await fireEvent.press(screen.getByText('Second'));
    await fireEvent.press(screen.getByText('Start this book'));
    expect(useReading.getState().books.find((b) => b.title === 'First')!.status).toBe('now');
    await fireEvent.press(screen.getByText('Start'));
    expect(useReading.getState().books.find((b) => b.title === 'Second')!.status).toBe('now');
    expect(useReading.getState().books.find((b) => b.title === 'First')!.status).toBe('next');
  });
  it('LEARN-Reading-14b finishing has Undo that puts the book and page back', async () => {
    const b = useReading.getState().addBook({ title: 'Born to Run', pages: 100, finishByDay: null, nudgeMin: null });
    useReading.getState().setPage(b.id, 40);
    await renderScreen(<><Reading /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Update page'));
    await fireEvent.changeText(screen.getByLabelText('Current page'), '100');
    await fireEvent.press(screen.getByText('Save page'));
    await fireEvent.press(screen.getByText('Finish'));
    expect(useReading.getState().books[0].status).toBe('done');
    await fireEvent.press(screen.getByText('Undo'));
    expect(useReading.getState().books[0]).toMatchObject({ status: 'now', finishedDay: null });
  });
});

describe('ScreenTime honesty', () => {
  it('LEARN-ScreenTime-01b with no limits saved it does not claim limits are waiting', async () => {
    const ScreenTime = (require('@/app/ScreenTime') as { default: () => React.ReactElement }).default;
    const { useScreenTime, empty } = require('@/features/screentime/store') as typeof import('@/features/screentime/store');
    useScreenTime.setState(empty());
    await renderScreen(<ScreenTime />);
    expect(screen.queryByText('Your limits are saved and wait here.')).toBeNull();
  });
});

describe('Report honesty', () => {
  const Report = (require('@/app/Report') as { default: () => React.ReactElement }).default;
  const { useRecap, empty, seed } = require('@/features/recap/store') as typeof import('@/features/recap/store');

  it('LEARN-Report-65b the Month tab with no monthly recap says it lands on the 1st, not Sunday', async () => {
    useRecap.setState(empty());
    await renderScreen(<Report />);
    await fireEvent.press(screen.getByText('Month'));
    expect(screen.getByText(/lands on the 1st at 9:00 am/)).toBeTruthy();
    expect(screen.queryByText(/lands Sunday/)).toBeNull();
  });
  it('LEARN-Report-63b Copy for AI does not claim to copy first names when the recap has none', async () => {
    const Clipboard = require('expo-clipboard') as { setStringAsync: jest.Mock };
    useRecap.setState(seed(Date.parse('2026-12-07T10:00:00Z')));
    useRecap.setState((s) => ({ snapshots: s.snapshots.map((x) => ({ ...x, care: [{ key: 'miss:Gym', t: 'Gym slipped', s: 'Missed 3 of 5 days' }], focus: [{ key: 'steady', t: 'Keep the streak going', s: 'Same time, same place' }] })) }));
    await renderScreen(<Report />);
    await fireEvent.press(screen.getByLabelText('Copy for AI'));
    expect(screen.queryByText(/including first names/)).toBeNull();
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalled());
  });
});
