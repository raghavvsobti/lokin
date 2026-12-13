import { router, useLocalSearchParams } from 'expo-router';
import { BackHandler, Platform, StyleSheet } from 'react-native';

import '@/features/goals/planners';
import '@/features/reading/planners';

import Alarms from '@/app/Alarms';
import Brain from '@/app/brain';
import GoalAdd from '@/app/GoalAdd';
import Goals from '@/app/Goals';
import Reading from '@/app/Reading';
import RecapPing from '@/app/RecapPing';
import Report from '@/app/Report';
import ScreenTime from '@/app/ScreenTime';
import { useGoals, empty as goalsEmpty, type NewGoal } from '@/features/goals/store';
import { useHabits } from '@/features/habits/store';
import { makeData, makeHabit, ticksFor } from '@/features/habits/__tests__/helpers';
import { useReading, empty as readingEmpty } from '@/features/reading/store';
import { compute, type PeriodStats } from '@/features/recap/compute';
import * as snapshotModule from '@/features/recap/snapshot';
import { closePeriods } from '@/features/recap/snapshot';
import { useRecap, empty as recapEmpty, snapshotKey, type RecapSnapshot } from '@/features/recap/store';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import { useInbox } from '@/lib/inbox';
import { reconcile, usePings } from '@/lib/notify';
import { formatDay } from '@/lib/format';
import { live } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { pickerCalls, queuePicked, scheduled, wallDate } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor, within } from '../render';

/** The tappable row that holds a title, so a test can read its trail. */
function rowOf(title: string) {
  let node = screen.getByText(title).parent;
  while (node && node.props.accessibilityRole !== 'button') node = node.parent;
  if (!node) throw new Error(`no row for ${title}`);
  return within(node);
}

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);
const manual: NewGoal = { name: 'Run 10 km', area: 'Body', unit: 'km', target: 10, progress: { mode: 'manual' }, dueDay: null, nextStep: '', nudge: null };
const book = (title: string, pages = 280) => useReading.getState().addBook({ title, pages, finishByDay: null, nudgeMin: null });

/** A recap snapshot made the way the app makes it, with the fields a test wants to change. */
function snap(over: Partial<RecapSnapshot> = {}, stats: Partial<PeriodStats> = {}): RecapSnapshot {
  const c = compute({
    period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', days: 7, habitExpected: 100, habitDone: 91, activeDays: 6,
    habitMisses: [{ id: 'gym', name: 'Gym', missed: 4, expected: 5 }], gymSessions: null, pagesRead: null, journalPages: null, ...stats,
  });
  return {
    id: 'snap-a', createdAt: 1, updatedAt: 1, deletedAt: null, period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', scheduledFor: atMin('2026-12-06', 1200),
    deliveredAt: null, seenAt: null, interstitialShownAt: null, plans: {}, ...c, ...over,
  };
}

beforeEach(async () => {
  await registry.whenHydrated();
  params({});
  useGoals.setState(goalsEmpty());
  useReading.setState(readingEmpty());
  useRecap.setState({ ...recapEmpty(), firstRunAt: 1 });
  useHabits.setState(makeData());
  useInbox.setState({ items: [] });
  useTasks.setState(tasksEmpty());
  jest.clearAllMocks();
  params({});
  (router.canGoBack as jest.Mock).mockReturnValue(true);
  useTestClock('2026-12-10T10:00');
});

const fillGoal = async (name: string, target: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText('Run 10 km'), name);
  await fireEvent.changeText(screen.getByLabelText('Target, empty'), target);
};

describe('Goals screen', () => {
  it('LEARN-Goals-12 a goal row reads its name, count, percent and next step to a screen reader', async () => {
    const g = useGoals.getState().addGoal({ ...manual, nextStep: 'run 6 km Saturday' });
    useGoals.getState().log(g.id, 5);
    await renderScreen(<Goals />);
    expect(screen.getByLabelText('Run 10 km, 5 of 10 km, 50 percent, next step: run 6 km Saturday')).toBeTruthy();
    expect(screen.getByLabelText('Add one to Run 10 km')).toBeTruthy();
  });
  it('LEARN-Goals-15 a goal done 95 days ago is hidden and one done 20 days ago is in Done', async () => {
    const day = 86_400_000;
    const old = useGoals.getState().addGoal({ ...manual, name: 'Old win' });
    const fresh = useGoals.getState().addGoal({ ...manual, name: 'Fresh win' });
    for (const [g, ago] of [[old, 95], [fresh, 20]] as const) {
      useGoals.getState().updateGoal(g.id, { base: 10 });
      useGoals.getState().setCompleted(g.id, Date.now() - ago * day);
    }
    await renderScreen(<Goals />);
    expect(screen.getByText('Fresh win')).toBeTruthy();
    expect(screen.queryByText('Old win')).toBeNull();
  });
});

describe('GoalAdd', () => {
  it('LEARN-GoalAdd-03 a goal named "Run 10 km" with target 5 saves target 5 and keeps its title', async () => {
    await renderScreen(<GoalAdd />);
    await fillGoal('Run 10 km', '5');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useGoals.getState().goals).toHaveLength(1));
    expect(useGoals.getState().goals[0]).toMatchObject({ name: 'Run 10 km', target: 5 });
  });
  it('LEARN-GoalAdd-04 a target of 0 says "Target must be above 0" and saves nothing', async () => {
    await renderScreen(<GoalAdd />);
    await fillGoal('Run 10 km', '0');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Target must be above 0')).toBeTruthy();
    expect(useGoals.getState().goals).toEqual([]);
  });
  it('LEARN-GoalAdd-06 a book with no pages says "Pages must be 1 to 5,000" and is not given 280 pages', async () => {
    params({ seg: 'Book' });
    await renderScreen(<GoalAdd />);
    await fireEvent.changeText(screen.getByPlaceholderText('A book on running'), 'Born to Run');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Pages must be 1 to 5,000')).toBeTruthy();
    expect(useReading.getState().books).toEqual([]);
  });
  it('LEARN-GoalAdd-12 cancelling a form with typing in it asks before it throws it away', async () => {
    await renderScreen(<GoalAdd />);
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(router.back).toHaveBeenCalledTimes(1);
    (router.back as jest.Mock).mockClear();
    await fireEvent.changeText(screen.getByPlaceholderText('Run 10 km'), 'Run');
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    await fireEvent.press(screen.getByText('Cancel'));
    await fireEvent.press(screen.getByText('Discard'));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
  it('LEARN-GoalAdd-14 a date before today on a new goal says "Pick a date from today"', async () => {
    await renderScreen(<GoalAdd />);
    await fillGoal('Run 10 km', '10');
    queuePicked(wallDate(2026, 12, 1));
    await fireEvent.press(screen.getByLabelText(/^By, /));
    expect(pickerCalls()[0]).toMatchObject({ mode: 'date', minimumDate: wallDate(2026, 12, 10) });
    await waitFor(() => expect(screen.getByLabelText(`By, ${formatDay('2026-12-01', 'short')}`)).toBeTruthy());
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Pick a date from today')).toBeTruthy();
    expect(useGoals.getState().goals).toEqual([]);
  });
  it('LEARN-GoalAdd-16 opened with seg=Book it is on Book: pages, no target', async () => {
    params({ seg: 'Book' });
    await renderScreen(<GoalAdd />);
    expect(screen.getByLabelText('Pages, empty')).toBeTruthy();
    expect(screen.getByPlaceholderText('A book on running')).toBeTruthy();
    expect(screen.queryByLabelText(/^Target, /)).toBeNull();
    expect(screen.getByText('Finish by')).toBeTruthy();
  });
  it('LEARN-GoalAdd-17 with Goal pings off a nudge saves the goal and schedules nothing, and a note says so', async () => {
    usePings.getState().set({ on: { ...usePings.getState().on, goal: false } });
    await renderScreen(<GoalAdd />);
    await fillGoal('Run 10 km', '10');
    await fireEvent.press(screen.getByText('Nudge me'));
    expect(screen.getByText('Goal pings are off')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useGoals.getState().goals).toHaveLength(1));
    expect(useGoals.getState().goals[0].nudge).not.toBeNull();
    await act(async () => { await reconcile(); });
    expect(scheduled().filter((n) => n.identifier.includes('goal:'))).toEqual([]);
    // With the ping on, the same goal is scheduled.
    // Goal pings fold into the Daily brief while it is on (D14), so turn the brief off to see the nudge alone.
    usePings.getState().set({ briefOn: false, on: { ...usePings.getState().on, goal: true } });
    await act(async () => { await reconcile(); });
    expect(scheduled().filter((n) => n.identifier.includes('goal:'))).toHaveLength(1);
  });
  it('LEARN-GoalAdd-18 the Target row reads its name and value to a screen reader', async () => {
    await renderScreen(<GoalAdd />);
    expect(screen.getByLabelText('Target, empty')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Target, empty'), '12');
    expect(screen.getByLabelText('Target, 12')).toBeTruthy();
  });
});

describe('Reading screen', () => {
  const toLastPage = async () => {
    await fireEvent.press(screen.getByText('Update page'));
    await fireEvent.changeText(screen.getByLabelText('Current page'), '280');
    await fireEvent.press(screen.getByText('Save page'));
  };
  it('LEARN-Reading-05 saving the last page and confirming Finish ends the book, starts the next and offers Undo', async () => {
    book('Born to Run');
    book('Next one');
    await renderScreen(<><Reading /><ToastHost /></>);
    await toLastPage();
    expect(screen.getByText('Mark as finished?')).toBeTruthy();
    expect(useReading.getState().books[0].status).toBe('now');
    await fireEvent.press(screen.getByText('Finish'));
    const [a, b] = useReading.getState().books;
    expect([a.status, b.status]).toEqual(['done', 'now']);
    expect(screen.getByText('Finished. Nice.')).toBeTruthy();
    expect(screen.getByText('Undo')).toBeTruthy();
  });
  it('LEARN-Reading-06 Undo after finishing puts the book back as the current one on its last page', async () => {
    book('Born to Run');
    book('Next one');
    await renderScreen(<><Reading /><ToastHost /></>);
    await toLastPage();
    await fireEvent.press(screen.getByText('Finish'));
    await fireEvent.press(screen.getByText('Undo'));
    const [a, b] = useReading.getState().books;
    expect(a).toMatchObject({ status: 'now', page: 280, finishedDay: null });
    expect(b.status).toBe('next');
  });
  it('LEARN-Reading-07 starting a Next up book asks first, and the current book goes back to Next up', async () => {
    book('First');
    book('Second');
    await renderScreen(<Reading />);
    await fireEvent.press(screen.getByText('Second'));
    await fireEvent.press(screen.getByText('Start this book'));
    expect(screen.getByText(/Start Second\? First goes back to Next up/)).toBeTruthy();
    expect(useReading.getState().books.map((x) => x.status)).toEqual(['now', 'next']);
    await fireEvent.press(screen.getByText('Start'));
    expect(useReading.getState().books.map((x) => x.status)).toEqual(['next', 'now']);
  });
  it('LEARN-Reading-12 Reopen on a finished book makes it the current one and the old current goes to Next up', async () => {
    const a = book('Old');
    book('Now reading');
    useReading.getState().finish(a.id);
    await renderScreen(<Reading />);
    expect(useReading.getState().books.map((x) => x.status)).toEqual(['done', 'now']);
    await fireEvent.press(screen.getByText('Old'));
    await fireEvent.press(screen.getByText('Reopen'));
    expect(useReading.getState().books.map((x) => x.status)).toEqual(['now', 'next']);
  });
  it('LEARN-Reading-14 with Reading pings off a book saved with a nudge schedules nothing', async () => {
    usePings.getState().set({ on: { ...usePings.getState().on, reading: false } });
    params({ seg: 'Book' });
    await renderScreen(<GoalAdd />);
    await fireEvent.changeText(screen.getByPlaceholderText('A book on running'), 'Born to Run');
    await fireEvent.changeText(screen.getByLabelText('Pages, empty'), '280');
    await fireEvent.press(screen.getByText('Nudge me'));
    expect(screen.getByText('Reading pings are off')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useReading.getState().books).toHaveLength(1));
    expect(useReading.getState().books[0].nudge).not.toBeNull();
    await act(async () => { await reconcile(); });
    expect(scheduled().filter((n) => n.identifier.includes('reading:'))).toEqual([]);
    usePings.getState().set({ briefOn: false, on: { ...usePings.getState().on, reading: true } });
    await act(async () => { await reconcile(); });
    expect(scheduled().filter((n) => n.identifier.includes('reading:'))).toHaveLength(1);
  });
  it('LEARN-Reading-16 the Update button says which page you are on', async () => {
    book('Born to Run');
    useReading.getState().setPage(useReading.getState().books[0].id, 112);
    await renderScreen(<Reading />);
    expect(screen.getByLabelText('Update page, currently 112 of 280')).toBeTruthy();
  });
});

describe('ScreenTime screen', () => {
  const asOs = (os: string) => { const was = Platform.OS; (Platform as { OS: string }).OS = os; return () => { (Platform as { OS: string }).OS = was; }; };
  it('LEARN-ScreenTime-02 off Android it says "Screen time is Android only." and shows no numbers', async () => {
    const restore = asOs('web');
    await renderScreen(<ScreenTime />);
    expect(screen.getByText('Screen time is Android only.')).toBeTruthy();
    expect(screen.queryByText(/\d+h\b|\d+m\b|\bmin\b/)).toBeNull();
    restore();
  });
  it('LEARN-ScreenTime-08 off Android it says what the phone will show, and that nothing is blocked or uploaded', async () => {
    const restore = asOs('web');
    await renderScreen(<ScreenTime />);
    expect(screen.getByText('Where it went')).toBeTruthy();
    expect(screen.getByText(/It never blocks anything/)).toBeTruthy();
    expect(screen.getByText(/Nothing is uploaded/)).toBeTruthy();
    restore();
  });
  it('LEARN-ScreenTime-03 on Android with no usage module in the build it says Android only and shows no numbers', async () => {
    const restore = asOs('android');
    await renderScreen(<ScreenTime />);
    expect(screen.getByText('Screen time is Android only.')).toBeTruthy();
    expect(screen.queryByText(/\d+h\b|\d+m\b|Big W/)).toBeNull();
    restore();
  });
  it('LEARN-ScreenTime-05 on iPhone it says iPhone keeps this to itself, with no Android steps and no numbers', async () => {
    const restore = asOs('ios');
    await renderScreen(<ScreenTime />);
    expect(screen.getByText('Screen time needs Android.')).toBeTruthy();
    expect(screen.getByText('iPhone keeps this to itself.')).toBeTruthy();
    expect(screen.queryByText(/Usage access/i)).toBeNull();
    expect(screen.queryByText('Turn on Usage access')).toBeNull();
    expect(screen.queryByText(/\d+h\b|\d+m\b|Big W/)).toBeNull();
    restore();
  });
  it('LEARN-ScreenTime-04 the Screen time row on Brain reads "Set up" until a day is read', async () => {
    await renderScreen(<Brain />);
    const row = rowOf('Screen time');
    expect(row.getByText('Set up')).toBeTruthy();
    expect(row.queryByText(/\d+h|\d+m/)).toBeNull();
  });
});

describe('RecapPing screen', () => {
  const captureBack = () => {
    const handlers: (() => boolean)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation(((_n: string, fn: () => boolean) => {
      handlers.push(fn);
      return { remove: () => { handlers.splice(handlers.indexOf(fn), 1); } };
    }) as never);
    return () => { for (const h of [...handlers].reverse()) if (h()) return true; return false; };
  };
  it('LEARN-RecapPing-03 a recap that dropped 3 hours ago reads "Sun 8:00 pm" and a fresh one reads "now"', async () => {
    useTestClock('2026-12-06T23:00');
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    expect(screen.getByText('Sun 8:00 pm')).toBeTruthy();
    expect(screen.queryByText('now')).toBeNull();
  });
  it('LEARN-RecapPing-03 a recap that dropped 10 minutes ago reads "now"', async () => {
    useTestClock('2026-12-06T20:10');
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    expect(screen.getByText('now')).toBeTruthy();
    expect(screen.queryByText('Sun 8:00 pm')).toBeNull();
  });
  it('LEARN-RecapPing-04 Open recap opens Report on that snapshot and sets seenAt', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    expect(useRecap.getState().snapshots[0].seenAt).toBeNull();
    await fireEvent.press(screen.getByText('Open recap'));
    expect(useRecap.getState().snapshots[0].seenAt).not.toBeNull();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Report', params: { key: 'week:2026-12-06' } });
  });
  it('LEARN-RecapPing-05 system back goes to Main, counts as shown, and leaves the recap unseen', async () => {
    const press = captureBack();
    (router.canGoBack as jest.Mock).mockReturnValue(false);
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    expect(press()).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/');
    const s = useRecap.getState().snapshots[0];
    expect(s.interstitialShownAt).not.toBeNull();
    expect(s.seenAt).toBeNull();
    expect(stat('recap.hasNew', undefined, Date.now())).toBe(true);
  });
  it('LEARN-RecapPing-06 with no snapshot the route sends you to Report', async () => {
    await renderScreen(<RecapPing />);
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Report' }));
  });
  it('LEARN-RecapPing-07 with Light appearance the screen keeps its dark lock screen background', async () => {
    useSettings.setState({ appearance: 'light' });
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    const colors = JSON.stringify(screen.toJSON());
    expect(colors).toContain('#0c0d12');
    expect(screen.getByText('Open recap')).toBeTruthy();
    useSettings.setState({ appearance: 'system' });
  });
  it('LEARN-RecapPing-08 a quiet week shows its own title and body, with the same button', async () => {
    useRecap.setState({ snapshots: [snap({}, { activeDays: 1 })] });
    await renderScreen(<RecapPing />);
    expect(screen.getByText('Your week was quiet')).toBeTruthy();
    expect(screen.getByText('Tick a few habits and the next one fills in.')).toBeTruthy();
    expect(screen.getByText('Open recap')).toBeTruthy();
  });
  it('LEARN-RecapPing-09 the Open recap button grows with the text and never has a fixed height', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    const label = screen.getByText('Open recap');
    expect(label.props.numberOfLines).toBeUndefined();
    let node = label.parent;
    let box: Record<string, unknown> | null = null;
    while (node && !box) {
      const st = StyleSheet.flatten(node.props.style) as Record<string, unknown> | undefined;
      if (st && st.minHeight) box = st;
      node = node.parent;
    }
    expect(box).not.toBeNull();
    expect(box!.minHeight).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeUndefined();
    expect(box!.maxHeight).toBeUndefined();
  });
  it('LEARN-RecapPing-10 a screen reader hears "Recap ready. Open recap" on one button', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<RecapPing />);
    const card = screen.getByLabelText(/^Recap ready\. Open recap\./);
    expect(card.props.accessibilityRole).toBe('button');
    expect(String(card.props.accessibilityLabel)).toContain('Your week just dropped');
  });
});

describe('Report screen', () => {
  const withNames = () => snap({}, { calls: [{ name: 'Asha Rao', late: 21, every: 14 }] });
  it('LEARN-Report-60 Plan it makes a task in project Recap, reads Planned and offers Undo', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<><Report /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Plan it: Show up for Gym'));
    const todo = live(useTasks.getState().todos).find((t) => t.title === 'Show up for Gym')!;
    expect(todo).toMatchObject({ project: 'Recap', due: '2026-12-12' });
    expect(screen.getByText('Planned')).toBeTruthy();
    expect(screen.getByText('Added to Tasks.')).toBeTruthy();
    expect(screen.getByText('Undo')).toBeTruthy();
  });
  it('LEARN-Report-61 Undo after Plan it removes the task and the button reads Plan it again', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<><Report /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Plan it: Show up for Gym'));
    await fireEvent.press(screen.getByText('Undo'));
    expect(live(useTasks.getState().todos).some((t) => t.title === 'Show up for Gym')).toBe(false);
    expect(screen.getByLabelText('Plan it: Show up for Gym')).toBeTruthy();
    expect(screen.queryByText('Planned')).toBeNull();
    expect(useRecap.getState().snapshots[0].plans).toEqual({});
  });
  it('LEARN-Report-62 the same line in next week\'s recap starts as Plan it', async () => {
    const lastWeek = snap({ plans: { 'habit:gym': 'todo-1' } });
    const thisWeek = snap({ id: 'snap-b', startDay: '2026-12-07', endDay: '2026-12-13', scheduledFor: atMin('2026-12-13', 1200) });
    useRecap.setState({ snapshots: [thisWeek, lastWeek] });
    params({ key: 'week:2026-12-06' });
    const first = await renderScreen(<Report />);
    expect(screen.getByText('Planned')).toBeTruthy();
    await first.unmount();
    params({ key: 'week:2026-12-13' });
    await renderScreen(<Report />);
    expect(screen.queryByText('Planned')).toBeNull();
    expect(screen.getByLabelText('Plan it: Show up for Gym')).toBeTruthy();
  });
  it('LEARN-Report-63 the first Copy for AI on a recap with a name asks about names', async () => {
    useRecap.setState({ snapshots: [withNames()] });
    await renderScreen(<Report />);
    await fireEvent.press(screen.getByLabelText('Copy for AI'));
    expect(screen.getByText('This copies your recap, including first names, to your clipboard. Nothing is sent.')).toBeTruthy();
    expect(screen.getByText('Copy without names')).toBeTruthy();
  });
  it('LEARN-Report-64 Copy without names puts "a friend" on the clipboard and no first name', async () => {
    const Clipboard = require('expo-clipboard') as { setStringAsync: jest.Mock };
    useRecap.setState({ snapshots: [withNames()] });
    await renderScreen(<Report />);
    await fireEvent.press(screen.getByLabelText('Copy for AI'));
    await fireEvent.press(screen.getByText('Copy without names'));
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalled());
    const text = Clipboard.setStringAsync.mock.calls[0][0] as string;
    expect(text).toContain('a friend is waiting');
    expect(text).not.toContain('Asha');
    expect(useRecap.getState().prefs.hideNamesInCopy).toBe(true);
  });
  it('LEARN-Report-65 with no recap the Week tab says No recap yet, when the first lands, and offers a preview', async () => {
    useRecap.setState(recapEmpty());
    await renderScreen(<Report />);
    expect(screen.getByText('No recap yet')).toBeTruthy();
    expect(screen.getByText('Your first one lands Sunday at 8:00 pm')).toBeTruthy();
    expect(screen.getByText('Preview this week so far')).toBeTruthy();
    expect(screen.queryByText('Take care')).toBeNull();
  });
  it('LEARN-Report-66 Preview shows "This week so far" and stores nothing', async () => {
    useRecap.setState(recapEmpty());
    useHabits.setState(makeData({ habits: [makeHabit({ id: 'pooja', name: 'Pooja' })], ticks: ticksFor('pooja', [0, -1, -2]) }));
    await renderScreen(<Report />);
    await fireEvent.press(screen.getByText('Preview this week so far'));
    expect(screen.getByText('This week so far')).toBeTruthy();
    expect(screen.getByLabelText('75 percent, habits')).toBeTruthy();
    expect(screen.getByText('Take care')).toBeTruthy();
    expect(screen.queryByText('No recap yet')).toBeNull();
    expect(useRecap.getState().snapshots).toEqual([]);
  });
  it('LEARN-Report-67 with 3 weekly recaps the Earlier group lists the 2 older ones, newest first', async () => {
    const mk = (id: string, end: string, start: string, big: string) => snap({ id, endDay: end, startDay: start, big, range: `r ${id}`, scheduledFor: atMin(end, 1200) });
    useRecap.setState({ snapshots: [mk('c', '2026-12-06', '2026-11-30', 'Solid week. Room to push.'), mk('b', '2026-11-29', '2026-11-23', 'Locked in this week.'), mk('a', '2026-11-22', '2026-11-16', 'Low week. Fresh start Monday.')] });
    await renderScreen(<Report />);
    expect(screen.getByText('Earlier')).toBeTruthy();
    expect(screen.getByText('r b')).toBeTruthy();
    expect(screen.getByText('r a')).toBeTruthy();
    expect(screen.getByText('Locked in this week.')).toBeTruthy();
    expect(screen.getAllByText('r c')).toHaveLength(1); // the range under the title, not a row in Earlier
    await fireEvent.press(screen.getByText('r b'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Report', params: { key: 'week:2026-11-29' } });
  });
  it('LEARN-Report-68 opening the recap sets seenAt and the Brain row stops saying New', async () => {
    // First run is now, so opening Report builds no other unseen recap.
    useRecap.setState({ snapshots: [snap()], firstRunAt: Date.now() });
    const brain = await renderScreen(<Brain />);
    expect(rowOf('The recap').getByText('New')).toBeTruthy();
    await brain.unmount();
    const report = await renderScreen(<Report />);
    await waitFor(() => expect(useRecap.getState().snapshots.find((x) => x.id === 'snap-a')!.seenAt).not.toBeNull());
    await report.unmount();
    await renderScreen(<Brain />);
    expect(rowOf('The recap').queryByText('New')).toBeNull();
    expect(rowOf('The recap').getByText('30 Nov to 6 Dec')).toBeTruthy();
  });
  it('LEARN-Report-69 when building the recap fails it says so and Try again builds it', async () => {
    const spy = jest.spyOn(snapshotModule, 'closePeriods').mockImplementation(() => { throw new Error('bad'); });
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<Report />);
    expect(screen.getByText('Could not build your recap. Try again.')).toBeTruthy();
    expect(useRecap.getState().snapshots).toHaveLength(1);
    spy.mockImplementation(() => 0);
    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.queryByText('Could not build your recap. Try again.')).toBeNull());
    expect(screen.getByText('Take care')).toBeTruthy();
    spy.mockRestore();
  });
  it('LEARN-Report-70 a new snapshot adds one Inbox recap item with the ping text, and no sample item', () => {
    closePeriods(useTestClock('2026-12-07T09:00'));
    const week = useRecap.getState().snapshots.find((s) => s.period === 'Week')!;
    const items = useInbox.getState().items.filter((i) => i.deletedAt === null && i.kind === 'recap');
    const mine = items.filter((i) => i.key === 'recap:week:2026-12-06');
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ title: week.ping.title, body: week.ping.body, to: 'Report' });
    expect(useInbox.getState().items.some((i) => /5 of 7 days on fire/.test(i.body))).toBe(false);
    closePeriods(Date.now());
    expect(useInbox.getState().items.filter((i) => i.key === 'recap:week:2026-12-06')).toHaveLength(1);
  });
  it('LEARN-Report-71 every Plan it button is at least 44 high', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<Report />);
    const btn = screen.getByLabelText('Plan it: Show up for Gym');
    expect(StyleSheet.flatten(btn.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });
  it('LEARN-Report-72 a hero tile reads "91 percent, habits" to a screen reader', async () => {
    useRecap.setState({ snapshots: [snap()] });
    await renderScreen(<Report />);
    expect(screen.getByLabelText('91 percent, habits')).toBeTruthy();
  });
});

describe('Recap times', () => {
  it('LEARN-Report-80 tapping Weekly recap on Alarms opens the recap times, not an alarm editor', async () => {
    await renderScreen(<Alarms />);
    await fireEvent.press(screen.getByText('Weekly recap'));
    expect(screen.getByLabelText(/^Weekly, Sunday, /)).toBeTruthy();
    expect(screen.getByLabelText(/^Monthly, 1st, /)).toBeTruthy();
    expect(router.push).not.toHaveBeenCalledWith(expect.objectContaining({ pathname: '/AlarmEdit' }));
  });
  it('LEARN-Report-81 with quiet hours 10 pm to 6 am a weekly time of 11 pm shows when it will land', async () => {
    useSettings.setState({ quietOn: true, quietFromMin: 1320, quietToMin: 360 });
    await renderScreen(<Alarms />);
    await fireEvent.press(screen.getByText('Weekly recap'));
    expect(screen.queryByText(/This lands in quiet hours/)).toBeNull();
    queuePicked(wallDate(2026, 12, 10, 1380));
    await fireEvent.press(screen.getByLabelText(/^Weekly, Sunday, /));
    await waitFor(() => expect(useRecap.getState().prefs.weeklyMin).toBe(1380));
    expect(screen.getByText('This lands in quiet hours, so it arrives at 6 am.')).toBeTruthy();
  });
});
