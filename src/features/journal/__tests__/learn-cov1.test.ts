import { Paths } from 'expo-file-system';

import { queuePhoto } from '../../../../test/learnCov1';
import { useTestClock } from '../../../../test/clock';
import { setLocale } from '../../../../test/mocks';
import { mediaExists, pickPhotos, uriOf } from '@/lib/media';
import { localePrefs } from '@/lib/settings';
import { live } from '@/lib/record';
import { monthCells, pattern, PATTERN_FALLBACK, type HabitDays } from '../mood';
import { empty, promptIdFor, streak, useJournal, yearAgo, type JournalEntry } from '../store';

beforeEach(() => useJournal.setState(empty()));
afterEach(() => jest.restoreAllMocks());

const write = (...days: string[]) => days.forEach((d) => useJournal.getState().saveDay(d, { text: `page ${d}` }));

describe('journal streak', () => {
  it('LEARN-Journal-07 pages on 3 days ending yesterday still count 3', () => {
    useTestClock('2026-12-10T09:00');
    write('2026-12-07', '2026-12-08', '2026-12-09');
    expect(streak(useJournal.getState().entries, '2026-12-10')).toBe(3);
    // A gap of two days ends it.
    expect(streak(useJournal.getState().entries, '2026-12-11')).toBe(0);
  });
  it('LEARN-Journal-08 pages across the spring and autumn clock changes count each calendar day once', () => {
    useTestClock('2027-03-15T09:00', 'America/Los_Angeles');
    write('2027-03-13', '2027-03-14', '2027-03-15');
    expect(streak(useJournal.getState().entries, '2027-03-15')).toBe(3);
    useJournal.setState(empty());
    useTestClock('2026-11-02T09:00', 'America/Los_Angeles');
    write('2026-10-31', '2026-11-01', '2026-11-02');
    expect(streak(useJournal.getState().entries, '2026-11-02')).toBe(3);
  });
  it('LEARN-Journal-09 on 29 Feb 2028 the year-ago lookup finds the page from 28 Feb 2027', () => {
    useTestClock('2028-02-29T09:00');
    write('2027-02-28', '2027-03-01');
    const day = yearAgo('2028-02-29');
    expect(day).toBe('2027-02-28');
    expect(live(useJournal.getState().entries).find((e) => e.day === day)?.text).toBe('page 2027-02-28');
  });
});

describe('journal prompt and photo', () => {
  it('LEARN-Journal-14 the prompt a page was saved under stays the same on later days', () => {
    useTestClock('2026-12-10T09:00');
    useJournal.getState().saveDay('2026-12-10', { text: 'first', promptId: promptIdFor('2026-12-10') });
    const id = useJournal.getState().entries[0].promptId;
    expect(id).toBe(promptIdFor('2026-12-10'));
    useTestClock('2026-12-13T09:00');
    useJournal.getState().saveDay('2026-12-10', { text: 'edited later' });
    expect(useJournal.getState().entries[0]).toMatchObject({ text: 'edited later', promptId: id });
    expect(promptIdFor('2026-12-11')).toBe((id + 1) % 7);
  });
  it('LEARN-Journal-16 a chosen photo is saved inside the app document folder and exists', async () => {
    useTestClock('2026-12-10T09:00');
    queuePhoto();
    const r = await pickPhotos({ feature: 'journal' });
    if (!r.ok) throw new Error(r.reason);
    useJournal.getState().saveDay('2026-12-10', { text: 'with photo', photo: r.value[0] });
    const e = useJournal.getState().entries[0] as JournalEntry;
    expect(e.photo).toBeDefined();
    expect(uriOf(e.photo!).startsWith(Paths.document.uri.replace(/\/+$/, ''))).toBe(true);
    expect(uriOf(e.photo!)).not.toContain('/cache/');
    expect(await mediaExists(e.photo!)).toBe(true);
  });
});

describe('Vibe check logic', () => {
  it('LEARN-Mood-05 February 2028 has 29 day cells', () => {
    const cells = monthCells(2028, 2, 0).filter(Boolean);
    expect(cells).toHaveLength(29);
    expect(cells[28]).toBe('2028-02-29');
    expect(monthCells(2027, 2, 0).filter(Boolean)).toHaveLength(28);
  });
  it('LEARN-Mood-06 with an en-US phone the week starts on Sunday', () => {
    setLocale({ languageTag: 'en-US', regionCode: 'US', firstWeekday: 1 });
    const start = localePrefs().weekStart;
    expect(start).toBe(6);
    // 1 Dec 2026 is a Tuesday: two blank cells (Sunday, Monday) come first.
    const cells = monthCells(2026, 12, start);
    expect(cells.slice(0, 3)).toEqual([null, null, '2026-12-01']);
    // A Monday-first phone has one.
    expect(monthCells(2026, 12, 0).slice(0, 2)).toEqual([null, '2026-12-01']);
  });
});

describe('Vibe check pattern', () => {
  const days = (from: number, n: number) => Array.from({ length: n }, (_, i) => `2026-11-${String(from + i).padStart(2, '0')}`);
  const page = (day: string, mood: 'Good' | 'Okay' | 'Low'): JournalEntry => ({ id: day, day, mood, text: 'x', promptId: 0, createdAt: 0, updatedAt: 0, deletedAt: null }) as JournalEntry;
  it('LEARN-Mood-09 a habit done on 6 Good days of 8 and 1 Good of 8 not-done days names the habit with 75%', () => {
    const tracked = days(1, 16);
    const done = tracked.slice(0, 8);
    const habit: HabitDays = { name: 'Gym', tracked, done };
    const entries = tracked.map((d, i) => page(d, i < 8 ? (i < 6 ? 'Good' : 'Okay') : i === 8 ? 'Good' : 'Low'));
    expect(pattern([habit], entries)).toBe('On days you Gym, 75% of pages are Good');
  });
  it('LEARN-Mood-11 with fewer than 5 not-done days that have a mood the fallback line shows', () => {
    const tracked = days(1, 16);
    const habit: HabitDays = { name: 'Gym', tracked, done: tracked.slice(0, 12) };
    const entries = tracked.map((d, i) => page(d, i < 12 ? 'Good' : 'Low'));
    expect(pattern([habit], entries)).toBe(PATTERN_FALLBACK);
    // The same data with 5 not-done days does give a line, so the guard is what returned the fallback.
    const five: HabitDays = { name: 'Gym', tracked, done: tracked.slice(0, 11) };
    expect(pattern([five], entries)).not.toBe(PATTERN_FALLBACK);
  });
});
