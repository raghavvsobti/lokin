import { router } from 'expo-router';
import { AppState } from 'react-native';

import Dictionary from '@/app/Dictionary';
import WordCheck from '@/app/WordCheck';
import Words from '@/app/Words';
import { nextInterval } from '@/features/cards/srs';
import { WORDS } from '@/features/words/list';
import { dueWords, useWords, empty as wordsEmpty, type WordKnown, type WordSave } from '@/features/words/store';
import { create, live } from '@/lib/record';
import { registry } from '@/lib/registry';
import { dayKey } from '@/lib/time';
import { ToastHost } from '@/ui';
import { useNudges } from '@/features/nudges/store';
import { useTestClock } from '../clock';
import { queuePicked, wallDate } from '../mocks';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  useWords.setState(wordsEmpty());
  jest.clearAllMocks();
  useTestClock('2026-12-10T10:00');
});
afterEach(() => jest.restoreAllMocks());

const TODAY = '2026-12-10';
const save = (word: string, patch: Partial<WordSave> = {}) => {
  useWords.getState().toggleSave(word);
  useWords.setState((s) => ({ bank: s.bank.map((b) => (b.word === word ? { ...b, ...patch } : b)) }));
};
const todaysDrop = () => useWords.getState().drops.find((d) => d.day === TODAY)!;
const resumeListeners = () => {
  const fns: ((s: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
    fns.push(fn);
    return { remove: jest.fn() };
  }) as unknown as typeof AppState.addEventListener);
  return fns;
};

describe('Words (Word drop)', () => {
  it('LEARN-Words-04 New to me saves the word as new and due today and shows the next word', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    await renderScreen(<><Words /><ToastHost /></>);
    const [first, second] = todaysDrop().words.map((w) => w.word);
    expect(screen.getByText(first)).toBeTruthy();
    await fireEvent.press(screen.getByText('New to me'));
    const row = live(useWords.getState().bank).find((b) => b.word === first)!;
    expect(row).toMatchObject({ interval: 0, dueDay: TODAY });
    expect(screen.getByText(second)).toBeTruthy();
    expect(screen.queryByText(first)).toBeNull();
  });
  it('LEARN-Words-05 leave and come back after word 1 and word 2 is showing', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    const first = await renderScreen(<Words />);
    const [one, two] = todaysDrop().words.map((w) => w.word);
    await fireEvent.press(screen.getByText('Knew it'));
    await first.unmount();
    await renderScreen(<Words />);
    expect(screen.getByText(two)).toBeTruthy();
    expect(screen.queryByText(one)).toBeNull();
  });
  it('LEARN-Words-07 with every word handled the screen says that is today’s drop', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    await renderScreen(<Words />);
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByText('New to me'));
    expect(screen.getByText('That is today’s drop')).toBeTruthy();
    expect(screen.getByText('Review again')).toBeTruthy();
    expect(screen.queryByText('New to me')).toBeNull();
    expect(screen.getByText('Memory check has 3 words ready')).toBeTruthy();
  });
  it('LEARN-Words-08 with no fresh words left the card says so and offers Reset known words', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    useWords.setState((s) => ({ known: WORDS.map((w) => create<WordKnown>({ word: w.word })), prefs: s.prefs }));
    await renderScreen(<Words />);
    expect(screen.getByText('You know every word in the list')).toBeTruthy();
    expect(screen.getByText('Reset known words')).toBeTruthy();
    expect(screen.queryByText('Knew it')).toBeNull();
  });
  it('LEARN-Words-09 confirming Reset known words empties the known list and words drop again', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    useWords.setState({ known: WORDS.map((w) => create<WordKnown>({ word: w.word })) });
    await renderScreen(<Words />);
    await fireEvent.press(screen.getByText('Reset known words'));
    expect(screen.getByText('Reset known words?')).toBeTruthy();
    expect(live(useWords.getState().known)).toHaveLength(WORDS.length);
    await fireEvent.press(screen.getByText('Reset'));
    expect(live(useWords.getState().known)).toEqual([]);
  });
  it('LEARN-Words-12 the first visit asks "Get a daily word ping?" and answering hides it for good', async () => {
    const view = await renderScreen(<Words />);
    expect(screen.getByText('Get a daily word ping?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Not now'));
    expect(screen.queryByText('Get a daily word ping?')).toBeNull();
    expect(useWords.getState().prefs.askedPing).toBe(true);
    await view.unmount();
    await renderScreen(<Words />);
    expect(screen.queryByText('Get a daily word ping?')).toBeNull();
  });
  it('LEARN-Words-14 when the day changes the new day’s drop shows and yesterday’s is kept', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    const fns = resumeListeners();
    await renderScreen(<Words />);
    const yesterday = todaysDrop().words.map((w) => w.word);
    await fireEvent.press(screen.getByText('Knew it'));
    useTestClock('2026-12-11T08:00');
    await act(async () => { fns.forEach((fn) => fn('active')); });
    const next = useWords.getState().drops.find((d) => d.day === '2026-12-11')!;
    await waitFor(() => expect(screen.getByText(next.words[0].word)).toBeTruthy());
    expect(yesterday).not.toContain(next.words[0].word);
    expect(todaysDrop().words[0].handled).toBe('knew');
    expect(useWords.getState().drops.filter((d) => d.deletedAt === null).map((d) => d.day)).toEqual(expect.arrayContaining([TODAY, '2026-12-11']));
  });
  it('LEARN-Words-15 there is no Hear it button before speech ships', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    await renderScreen(<Words />);
    expect(screen.getByText('Knew it')).toBeTruthy();
    expect(screen.queryByText(/hear it/i)).toBeNull();
    expect(screen.queryByLabelText(/hear it/i)).toBeNull();
  });
  it('LEARN-Words-19 a screen reader hears "Word 2 of 3" on the counter', async () => {
    useWords.getState().setPrefs({ askedPing: true });
    await renderScreen(<Words />);
    expect(screen.getByLabelText('Word 1 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByText('Knew it'));
    expect(screen.getByLabelText('Word 2 of 3')).toBeTruthy();
    expect(screen.getByText('2 of 3')).toBeTruthy();
  });
});

describe('WordCheck (Memory check)', () => {
  const flipTo = async (grade: string) => {
    await fireEvent.press(screen.getByText('Flip'));
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${grade}, `)));
  };
  it('LEARN-WordCheck-05 Forgot on word A with 2 words brings A back once, after B', async () => {
    save('Laconic', { dueDay: '2026-12-09' });
    save('Ebullient', { dueDay: '2026-12-10' });
    await renderScreen(<><WordCheck /><ToastHost /></>);
    expect(screen.getByText('Laconic')).toBeTruthy();
    await flipTo('Forgot');
    expect(screen.getByText('Ebullient')).toBeTruthy();
    await flipTo('Easy');
    expect(screen.getByText('Laconic')).toBeTruthy();
    await flipTo('Forgot');
    // Brought back once only: the second Forgot ends the session.
    expect(screen.getByText('All done')).toBeTruthy();
    expect(screen.queryByText('Flip')).toBeNull();
  });
  it('LEARN-WordCheck-06 Undo after a grade restores the interval and the word’s place in the queue', async () => {
    save('Laconic', { dueDay: '2026-12-09', interval: 7 });
    save('Ebullient', { dueDay: '2026-12-10', interval: 0 });
    await renderScreen(<><WordCheck /><ToastHost /></>);
    await flipTo('Forgot');
    expect(live(useWords.getState().bank).find((b) => b.word === 'Laconic')).toMatchObject({ interval: 1, dueDay: '2026-12-11' });
    expect(screen.getByText('Ebullient')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(live(useWords.getState().bank).find((b) => b.word === 'Laconic')).toMatchObject({ interval: 7, dueDay: '2026-12-09' });
    expect(screen.getByText('Laconic')).toBeTruthy();
    expect(screen.getByText('1 of 2')).toBeTruthy();
    // Grading Easy now works from the restored interval.
    await flipTo('Easy');
    expect(live(useWords.getState().bank).find((b) => b.word === 'Laconic')!.interval).toBe(14);
  });
  it('LEARN-WordCheck-07 after 3 words the summary says "3 words checked" with the grade counts', async () => {
    save('Laconic', { dueDay: '2026-12-08' });
    save('Ebullient', { dueDay: '2026-12-09' });
    save('Equanimity', { dueDay: '2026-12-10' });
    await renderScreen(<><WordCheck /><ToastHost /></>);
    await flipTo('Easy');
    await flipTo('Kinda');
    await flipTo('Easy');
    expect(screen.getByText('All done')).toBeTruthy();
    expect(screen.getByText('3 words checked. See you tomorrow.')).toBeTruthy();
    expect(screen.getByText('Easy 2, Kinda 1, Forgot 0')).toBeTruthy();
    expect(screen.getByText('Back to Word drop')).toBeTruthy();
  });
  it('LEARN-WordCheck-08 with words saved but none due it says when the next one is', async () => {
    save('Laconic', { interval: 3, dueDay: '2026-12-11' });
    await renderScreen(<WordCheck />);
    expect(screen.getByText('Nothing to check')).toBeTruthy();
    expect(screen.getByText('Nothing due. Next one is tomorrow')).toBeTruthy();
    expect(screen.queryByText('Flip')).toBeNull();
  });
  it('LEARN-WordCheck-09 with an empty bank it says to save some in Word drop', async () => {
    await renderScreen(<WordCheck />);
    expect(screen.getByText('No words due. Save some in Word drop.')).toBeTruthy();
    expect(screen.getByText('Back to Word drop')).toBeTruthy();
  });
  it('LEARN-WordCheck-10 a word the list no longer has is skipped and the others still show', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    save('Laconic', { dueDay: '2026-12-10' });
    useWords.setState((s) => ({ bank: [create<WordSave>({ word: 'Zzxqvword', interval: 0, dueDay: '2026-12-09', source: 'search' }), ...s.bank] }));
    expect(dueWords(useWords.getState().bank, TODAY)[0].word).toBe('Zzxqvword');
    await renderScreen(<WordCheck />);
    expect(screen.getByText('Laconic')).toBeTruthy();
    expect(screen.getByText('1 of 1')).toBeTruthy();
    expect(screen.queryByText('Zzxqvword')).toBeNull();
    warn.mockRestore();
  });
  it('LEARN-WordCheck-11 with 40 words due a session is capped and reads "1 of 30"', async () => {
    WORDS.slice(0, 40).forEach((w) => save(w.word, { dueDay: TODAY }));
    expect(dueWords(useWords.getState().bank, TODAY)).toHaveLength(40);
    await renderScreen(<WordCheck />);
    expect(screen.getByText('1 of 30')).toBeTruthy();
  });
  it('LEARN-WordCheck-13 a screen reader hears each grade with its wait, "Forgot, tomorrow"', async () => {
    save('Laconic', { interval: 7, dueDay: TODAY });
    await renderScreen(<WordCheck />);
    await fireEvent.press(screen.getByText('Flip'));
    expect(screen.getByLabelText('Forgot, tomorrow')).toBeTruthy();
    expect(screen.getByLabelText('Kinda, 3 days')).toBeTruthy();
    expect(screen.getByLabelText('Easy, 14 days')).toBeTruthy();
  });
  it('LEARN-WordCheck-14 the note under the card is built from the real intervals', async () => {
    await renderScreen(<WordCheck />);
    const a = nextInterval(0, 'easy');
    const b = nextInterval(a, 'easy');
    const c = nextInterval(b, 'easy');
    expect(screen.getByText(`Easy words come back after ${a}, ${b}, then ${c} days. Forgotten ones return tomorrow.`)).toBeTruthy();
  });
});

describe('Dictionary (Word bank)', () => {
  const search = async (q: string) => { await fireEvent.changeText(screen.getByPlaceholderText('Search the word list'), q); };
  it('LEARN-Dictionary-01 a fresh install shows 0, 0, 0 and the empty My words note', async () => {
    await renderScreen(<Dictionary />);
    expect(screen.getAllByText('0')).toHaveLength(3);
    for (const t of ['saved', 'locked in', 'due now']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.getByText('My words')).toBeTruthy();
    expect(screen.getByText('Search a word and save it. It joins your Memory check.')).toBeTruthy();
  });
  it('LEARN-Dictionary-04 tapping a result that is not saved saves it and it appears in My words', async () => {
    await renderScreen(<Dictionary />);
    await search('laconic');
    expect(screen.getByText('Save')).toBeTruthy();
    await fireEvent.press(screen.getByText('Laconic'));
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(live(useWords.getState().bank).map((b) => b.word)).toEqual(['Laconic']);
    await search('');
    expect(screen.getByText('My words')).toBeTruthy();
    expect(screen.getByText('Laconic')).toBeTruthy();
    expect(screen.getByLabelText('Remove Laconic')).toBeTruthy();
    expect(screen.getByText('New')).toBeTruthy();
  });
  it('LEARN-Dictionary-05 tapping Saved removes the word and Undo brings it back', async () => {
    save('Laconic');
    await renderScreen(<><Dictionary /><ToastHost /></>);
    await search('laconic');
    expect(screen.getByText('Saved')).toBeTruthy();
    await fireEvent.press(screen.getByText('Laconic'));
    expect(live(useWords.getState().bank)).toEqual([]);
    expect(screen.getByText('Removed from your word bank.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Undo'));
    expect(live(useWords.getState().bank).map((b) => b.word)).toEqual(['Laconic']);
    expect(screen.getByText('Saved')).toBeTruthy();
  });
  it('LEARN-Dictionary-06 the search box promises the word list, not any word', async () => {
    await renderScreen(<Dictionary />);
    expect(screen.getByPlaceholderText('Search the word list')).toBeTruthy();
    expect(screen.queryByPlaceholderText(/any word/i)).toBeNull();
  });
  it('LEARN-Dictionary-07 picking 9:30 am on Drop time sets 570 minutes and stays on the screen', async () => {
    useNudges.getState().setWordTimes(1);
    queuePicked(wallDate(2026, 12, 10, 570));
    await renderScreen(<Dictionary />);
    expect(useWords.getState().prefs.dropMin).toBe(780);
    await fireEvent.press(screen.getByLabelText(/^Drop time, /));
    expect(useWords.getState().prefs.dropMin).toBe(570);
    expect(screen.getByLabelText(/^Drop time, 9:30/i)).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
  it('VOCAB-16 with 3 a day the Dictionary shows a note in place of Drop time', async () => {
    useNudges.getState().setWordTimes(3);
    await renderScreen(<Dictionary />);
    expect(screen.queryByLabelText(/^Drop time, /)).toBeNull();
    expect(screen.getByText('Reminders come 3 times a day. Change that in Pings.')).toBeTruthy();
    useNudges.getState().setWordTimes(1);
  });

  it('LEARN-Dictionary-08 Words a day picks 1 straight from 5 with no wrap', async () => {
    useWords.getState().setPerDay(5);
    await renderScreen(<Dictionary />);
    expect(screen.getByText('5')).toBeTruthy();
    await fireEvent.press(screen.getByText('Words a day'));
    await fireEvent.press(screen.getByText('1'));
    expect(useWords.getState().prefs.perDay).toBe(1);
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.queryByText('5')).toBeNull();
  });
  it('LEARN-Dictionary-12 a search with no match says so', async () => {
    await renderScreen(<Dictionary />);
    await search('zzzzqqqq');
    expect(screen.getByText('No match in the offline list.')).toBeTruthy();
    expect(screen.getByText('Add your own word')).toBeTruthy();
  });
  it('LEARN-Dictionary-13 adding your own word with a meaning saves it with a Yours tag', async () => {
    await renderScreen(<><Dictionary /><ToastHost /></>);
    await search('Zorble');
    await fireEvent.press(screen.getByText('Add your own word'));
    expect(screen.getByLabelText('Word').props.value).toBe('Zorble');
    await fireEvent.press(screen.getByText('Save word'));
    expect(screen.getByText('Add a word and a meaning.')).toBeTruthy();
    expect(live(useWords.getState().bank)).toEqual([]);
    await fireEvent.changeText(screen.getByLabelText('Meaning'), 'A made up thing.');
    await fireEvent.press(screen.getByText('Save word'));
    expect(live(useWords.getState().bank)[0]).toMatchObject({ word: 'Zorble', source: 'custom', custom: { mean: 'A made up thing.' } });
    expect(screen.getByText('Zorble, Yours')).toBeTruthy();
    expect(screen.getByText('A made up thing.')).toBeTruthy();
  });
  it('LEARN-Dictionary-14 with 5,000 words saved See all draws a window of rows, fast', async () => {
    const rows = Array.from({ length: 5000 }, (_, i) => create<WordSave>({ word: `Word${i}`, interval: 0, dueDay: dayKey(), source: 'custom', custom: { mean: `Meaning ${i}` } }, 1_000 + i));
    useWords.setState({ bank: rows });
    await renderScreen(<Dictionary />);
    const t0 = performance.now();
    await fireEvent.press(screen.getByText('See all'));
    const ms = performance.now() - t0;
    const drawn = screen.getAllByLabelText(/^Remove Word/).length;
    expect(drawn).toBeGreaterThan(3);
    expect(drawn).toBeLessThan(300);
    expect(ms).toBeLessThan(300);
    expect(screen.getAllByText('5000').length).toBeGreaterThan(0);
    expect(screen.getByText('Show more')).toBeTruthy();
  });
  it('LEARN-Dictionary-18 a screen reader hears a result as "Save Laconic", and "Saved" ones as a remove', async () => {
    await renderScreen(<Dictionary />);
    await search('laconic');
    expect(screen.getByLabelText('Save Laconic')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Save Laconic'));
    expect(screen.queryByLabelText('Save Laconic')).toBeNull();
    expect(screen.getByLabelText('Remove Laconic')).toBeTruthy();
  });
});
