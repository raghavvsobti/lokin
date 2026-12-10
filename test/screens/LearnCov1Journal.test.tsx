import { router, useLocalSearchParams } from 'expo-router';
import { AppState } from 'react-native';

import Brain from '@/app/brain';
import CardAdd from '@/app/CardAdd';
import Journal from '@/app/Journal';
import Mood from '@/app/Mood';
import { useCards, empty as cardsEmpty } from '@/features/cards/store';
import { useGrow, empty as growEmpty } from '@/features/grow/store';
import { useJournal, empty as journalEmpty, streak, type JournalEntry, type Mood as MoodName } from '@/features/journal/store';
import { live } from '@/lib/record';
import { registry } from '@/lib/registry';
import { mediaExists, uriOf } from '@/lib/media';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { documentDirectory, queuePhoto } from '../learnCov1';
import { act, fireEvent, renderScreen, screen, waitFor, within } from '../render';

const params = (p: Record<string, string>) => (useLocalSearchParams as jest.Mock).mockReturnValue(p);
const TODAY = '2026-12-10';

beforeEach(async () => {
  await registry.whenHydrated();
  useJournal.setState(journalEmpty());
  useCards.setState(cardsEmpty());
  useGrow.setState(growEmpty());
  jest.clearAllMocks();
  params({});
  (router.canGoBack as jest.Mock).mockReturnValue(true);
  useTestClock(`${TODAY}T10:00`);
});
afterEach(() => jest.restoreAllMocks());

const page = (day: string, patch: Partial<Pick<JournalEntry, 'text' | 'mood' | 'photo'>> = { text: `page ${day}` }) => useJournal.getState().saveDay(day, patch);
const live_ = () => live(useJournal.getState().entries);
const resumeListeners = () => {
  const fns: ((s: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
    fns.push(fn);
    return { remove: jest.fn() };
  }) as unknown as typeof AppState.addEventListener);
  return fns;
};

describe('Journal (Brain dump)', () => {
  it('LEARN-Journal-11 a route with tomorrow opens today’s page instead', async () => {
    page(TODAY, { text: 'Today’s words' });
    params({ day: '2026-12-11' });
    await renderScreen(<Journal />);
    expect(screen.getByDisplayValue('Today’s words')).toBeTruthy();
    expect(screen.getByText('Thursday, December 10')).toBeTruthy();
    expect(screen.queryByText('Friday, December 11')).toBeNull();
  });
  it('LEARN-Journal-12 deleting a saved page asks first, marks it deleted, and Undo restores it', async () => {
    page(TODAY, { text: 'Keep me', mood: 'Good' });
    await renderScreen(<><Journal /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Delete page'));
    expect(screen.getByText('Delete this page?')).toBeTruthy();
    expect(live_()).toHaveLength(1);
    await fireEvent.press(screen.getByText('Delete'));
    expect(useJournal.getState().entries[0].deletedAt).not.toBeNull();
    expect(live_()).toHaveLength(0);
    expect(screen.queryByDisplayValue('Keep me')).toBeNull();
    await fireEvent.press(screen.getByText('Undo'));
    expect(useJournal.getState().entries[0].deletedAt).toBeNull();
    expect(screen.getByDisplayValue('Keep me')).toBeTruthy();
  });
  it('LEARN-Journal-13 with no older pages the throwback says where they will show up', async () => {
    await renderScreen(<Journal />);
    expect(screen.getByText('Throwback')).toBeTruthy();
    expect(screen.getByText('Your old pages show up here.')).toBeTruthy();
    page('2026-12-09', { text: 'Yesterday I walked' });
    await renderScreen(<Journal />);
    expect(screen.getByText('Yesterday')).toBeTruthy();
    expect(screen.getByText('Yesterday I walked')).toBeTruthy();
  });
  it('LEARN-Journal-15 past midnight with the screen open, coming back shows "It is a new day"', async () => {
    const fns = resumeListeners();
    await renderScreen(<Journal />);
    expect(screen.queryByText('It is a new day')).toBeNull();
    useTestClock('2026-12-11T00:05');
    await act(async () => { fns.forEach((fn) => fn('active')); });
    await waitFor(() => expect(screen.getByText('It is a new day')).toBeTruthy());
    expect(screen.getByText('Thursday, December 10')).toBeTruthy();
    await fireEvent.press(screen.getByText('Open today’s page'));
    expect(screen.getByText('Friday, December 11')).toBeTruthy();
    expect(screen.queryByText('It is a new day')).toBeNull();
  });
  it('LEARN-Journal-17 when the photo file is gone the page shows "Photo missing"', async () => {
    queuePhoto();
    await renderScreen(<Journal />);
    await fireEvent.press(screen.getByText('Add photo'));
    await waitFor(() => expect(screen.getByLabelText('Photo for this page')).toBeTruthy());
    const ref = live_()[0].photo!;
    expect(uriOf(ref).startsWith(documentDirectory())).toBe(true);
    // Reopen the page after the file was deleted from the phone.
    const { File } = require('expo-file-system') as typeof import('expo-file-system');
    new File(uriOf(ref)).delete();
    await renderScreen(<Journal />);
    await waitFor(() => expect(screen.getByText('Photo missing')).toBeTruthy());
  });
  it('LEARN-Journal-18 pasting 20,001 characters keeps 20,000 and says the page is long', async () => {
    await renderScreen(<Journal />);
    const field = screen.getByLabelText(/\?$/);
    await fireEvent.changeText(field, 'a'.repeat(20_001));
    expect(screen.getByDisplayValue('a'.repeat(20_000))).toBeTruthy();
    expect(screen.queryByDisplayValue('a'.repeat(20_001))).toBeNull();
    expect(screen.getByText('That is a long page. Start a new one tomorrow.')).toBeTruthy();
  });
  it('LEARN-Journal-21 the mood choice is three radios and the picked one is announced as selected', async () => {
    await renderScreen(<Journal />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.props.accessibilityLabel)).toEqual(['Good', 'Okay', 'Low']);
    for (const r of radios) expect(r.props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.press(screen.getByLabelText('Okay'));
    const after = screen.getAllByRole('radio');
    expect(after.map((r) => !!r.props.accessibilityState.selected)).toEqual([false, true, false]);
    expect(screen.getByLabelText('Mood')).toBeTruthy();
  });
});

describe('Mood (Vibe check)', () => {
  const moods = (entries: [string, MoodName][]) => entries.forEach(([d, m]) => page(d, { text: '', mood: m }));
  it('LEARN-Mood-03 in the current month the Next month button is disabled', async () => {
    await renderScreen(<Mood />);
    expect(screen.getByLabelText('Next month').props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByLabelText('Previous month').props.accessibilityState).toMatchObject({ disabled: false });
    await fireEvent.press(screen.getByLabelText('Next month'));
    expect(screen.getByText('December')).toBeTruthy();
  });
  it('LEARN-Mood-04 Previous month shows November with November’s counts', async () => {
    moods([['2026-11-03', 'Good'], ['2026-11-04', 'Good'], ['2026-11-05', 'Low'], ['2026-12-02', 'Okay']]);
    await renderScreen(<Mood />);
    await fireEvent.press(screen.getByLabelText('Previous month'));
    expect(screen.getByText('November 2026')).toBeTruthy();
    expect(screen.getByLabelText('3 November, Good')).toBeTruthy();
    expect(screen.getByText('3 of 30')).toBeTruthy();
    // Good 2, Okay 0, Low 1.
    expect(within(screen.getByText('good days').parent!).getByText('2')).toBeTruthy();
    expect(within(screen.getByText('low').parent!).getByText('1')).toBeTruthy();
    expect(within(screen.getByText('okay').parent!).getByText('0')).toBeTruthy();
    // Next month is allowed again from November.
    expect(screen.getByLabelText('Next month').props.accessibilityState).toMatchObject({ disabled: false });
  });
  it('LEARN-Mood-07 tapping a day opens the Brain dump page for that day', async () => {
    await renderScreen(<Mood />);
    await fireEvent.press(screen.getByLabelText('5 December'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/Journal', params: { day: '2026-12-05' } });
  });
  it('LEARN-Mood-08 a day after today is disabled and does not open anything', async () => {
    await renderScreen(<Mood />);
    const future = screen.getByLabelText('12 December');
    expect(future.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(future);
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByLabelText('10 December').props.accessibilityState).toMatchObject({ disabled: false });
  });
  const lows = (n: number) => moods(Array.from({ length: n }, (_, i): [string, MoodName] => [`2026-12-${String(10 - i).padStart(2, '0')}`, 'Low']));
  it('LEARN-Mood-12 with 7 Low days in the last 14 the care note stays hidden', async () => {
    lows(7);
    await renderScreen(<Mood />);
    expect(screen.queryByText(/Talk to someone you trust/)).toBeNull();
  });
  it('LEARN-Mood-13 with 8 Low days in the last 14 the care note shows', async () => {
    lows(8);
    await renderScreen(<Mood />);
    expect(screen.getByText('Low for two weeks? Talk to someone you trust or a doctor.')).toBeTruthy();
  });
  it('LEARN-Mood-14 tapping Okay on a day with no mood saves an empty page with Okay and leaves the streak', async () => {
    page('2026-12-09', { text: 'wrote yesterday' });
    const before = streak(useJournal.getState().entries, TODAY);
    expect(before).toBe(1);
    await renderScreen(<Mood />);
    expect(screen.getByText('How is today?')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Okay'));
    const today = live_().find((e) => e.day === TODAY)!;
    expect(today).toMatchObject({ mood: 'Okay', text: '' });
    expect(streak(useJournal.getState().entries, TODAY)).toBe(before);
    expect(screen.queryByText('How is today?')).toBeNull();
  });
  it('LEARN-Mood-15 an empty month says nothing is logged yet', async () => {
    await renderScreen(<Mood />);
    expect(screen.getByText('Nothing logged yet. Pick a mood above or write a page.')).toBeTruthy();
    await act(async () => { moods([['2026-12-02', 'Good']]); });
    expect(screen.queryByText('Nothing logged yet. Pick a mood above or write a page.')).toBeNull();
  });
  it('LEARN-Mood-16 a screen reader hears a cell as "5 December, Good"', async () => {
    moods([['2026-12-05', 'Good'], ['2026-12-06', 'Low']]);
    await renderScreen(<Mood />);
    expect(screen.getByLabelText('5 December, Good')).toBeTruthy();
    expect(screen.getByLabelText('6 December, Low')).toBeTruthy();
    expect(screen.getByLabelText('7 December')).toBeTruthy();
    expect(screen.getByLabelText('Legend')).toBeTruthy();
  });
});

describe('Brain and CardAdd gaps', () => {
  it('LEARN-Cards-22 one skill reads "1 skill" and three read "3 skills"', async () => {
    useGrow.getState().addSkill('Guitar', 20);
    await renderScreen(<Brain />);
    expect(screen.getByText('1 skill')).toBeTruthy();
    useGrow.getState().addSkill('Cooking', 20);
    useGrow.getState().addSkill('Spanish', 20);
    await waitFor(() => expect(screen.getByText('3 skills')).toBeTruthy());
  });
  it('LEARN-CardAdd-18 the front and back fields are announced as "Front" and "Back"', async () => {
    await renderScreen(<CardAdd />);
    const front = screen.getByLabelText('Front');
    const back = screen.getByLabelText('Back');
    expect(front.props.onChangeText).toBeDefined();
    expect(back.props.onChangeText).toBeDefined();
    expect(front).not.toBe(back);
  });
  it('LEARN-CardAdd-11 a picked picture is stored inside the app folder, not the cache, and the file exists', async () => {
    const deck = useCards.getState().addDeck('Space')!;
    queuePhoto();
    await renderScreen(<CardAdd />);
    await fireEvent.changeText(screen.getByLabelText('Front'), 'Q');
    await fireEvent.changeText(screen.getByLabelText('Back'), 'A');
    await fireEvent.press(screen.getByText('Picture'));
    await waitFor(() => expect(screen.getByLabelText('Picture added')).toBeTruthy());
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useCards.getState().cards).toHaveLength(1));
    const card = useCards.getState().cards[0];
    expect(card.deckId).toBe(deck.id);
    expect(card.picture).toBeDefined();
    expect(card.picture!.path.startsWith('media/cards/')).toBe(true);
    expect(uriOf(card.picture!).startsWith(documentDirectory())).toBe(true);
    expect(uriOf(card.picture!)).not.toMatch(/cache|tmp/);
    expect(await mediaExists(card.picture!)).toBe(true);
  });
});

