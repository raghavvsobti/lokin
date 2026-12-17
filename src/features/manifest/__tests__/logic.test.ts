import { create } from '@/lib/record';
import {
  bestOf, countsFromFor, creditHeard, dayComplete, defaultTime, describe as describeItem, isHeard, manifestPingText, manifestedLine, markOf, modeMet,
  newHeard, nextPending, partOfDay, pendingCount, picturesLine, pingTail, statementOf, streakOf, suggestTime, tileHeight, tilesOf, titleFrom,
  withDay, type Manifestation, type SessionMark,
} from '../logic';

const D = '2026-12-10';
const item = (over: Partial<Manifestation> & { slots: Manifestation['slots'] }): Manifestation =>
  create<Manifestation>({
    title: 'T', titleLocked: false, text: 'I am calm', mode: 'Read', recordingId: null, goalId: null, since: '2026-01-01', countsFrom: '2026-01-01',
    pausedAt: null, cameTrueAt: null, ...over,
  });
const slot = (id: string, minutes: number) => ({ id, minutes });
const done = (m: Manifestation, s: { id: string }, day = D): SessionMark =>
  create<SessionMark>({ id: `${day}:${s.id}`, manifestationId: m.id, slotId: s.id, day, read: true, heard: true, done: true, doneAt: 1 });

describe('GROW flame rule', () => {
  it('GROW-Manifest-02 with no manifestations the day is not complete and the streak is 0', () => {
    expect(dayComplete([], [], D)).toBe(false);
    expect(streakOf([], D)).toBe(0);
  });

  it('GROW-Manifest-03 the day lights only when every session of every manifestation is done', () => {
    const a = item({ slots: [slot('a1', 390), slot('a2', 780), slot('a3', 1320)] });
    const b = item({ slots: [slot('b1', 390)] });
    const marks = [done(a, a.slots[0]), done(a, a.slots[1]), done(a, a.slots[2])];
    expect(dayComplete([a, b], marks, D)).toBe(false);
    expect(dayComplete([a, b], [...marks, done(b, b.slots[0])], D)).toBe(true);
    expect(dayComplete([a, b], [...marks.slice(0, 2), done(b, b.slots[0])], D)).toBe(false);
  });

  it('GROW-Manifest-04 lit D-1 and D-2 give 2, and 3 once today is lit', () => {
    expect(streakOf(['2026-12-08', '2026-12-09'], D)).toBe(2);
    expect(streakOf(['2026-12-08', '2026-12-09', D], D)).toBe(3);
  });

  it('GROW-Manifest-05 lit D-1 and D-3 give 1', () => {
    expect(streakOf(['2026-12-07', '2026-12-09'], D)).toBe(1);
  });

  it('GROW-Manifest-24 adding a day never removes past lit days, even with the clock set back', () => {
    const lit = ['2026-12-08', '2026-12-09'];
    expect(withDay(lit, '2026-12-01')).toEqual(['2026-12-01', '2026-12-08', '2026-12-09']);
    expect(withDay(lit, '2026-12-09')).toEqual(lit);
  });

  it('GROW-Manifest-06 a manifestation with a slot already past counts from tomorrow unless Count today is on', () => {
    const slots = [slot('s', 390)];
    expect(countsFromFor(slots, 16 * 60, D, false)).toBe('2026-12-11');
    expect(countsFromFor(slots, 16 * 60, D, true)).toBe(D);
    expect(countsFromFor([slot('s', 20 * 60)], 16 * 60, D, false)).toBe(D);
    // and today can still light without the new item
    const old = item({ slots: [slot('o', 360)] });
    const fresh = item({ slots: slots, countsFrom: '2026-12-11' });
    expect(dayComplete([old, fresh], [done(old, old.slots[0])], D)).toBe(true);
  });

  it('GROW-Manifest-09 a paused or came-true manifestation leaves the day sessions, history stays', () => {
    const a = item({ slots: [slot('a', 360)] });
    const paused = { ...a, pausedAt: 5 };
    expect(pendingCount([paused], [], D)).toBe(0);
    expect(pendingCount([{ ...a, cameTrueAt: D }], [], D)).toBe(0);
    expect(pendingCount([a], [], D)).toBe(1);
  });

  it('GROW-Manifest-16 marks hang on the slot id, so moving the time keeps today done', () => {
    const a = item({ slots: [slot('a', 780)] });
    const marks = [done(a, a.slots[0])];
    const moved = { ...a, slots: [{ id: 'a', minutes: 810 }] };
    expect(markOf(marks, D, 'a').done).toBe(true);
    expect(dayComplete([moved], marks, D)).toBe(true);
  });

  it('GROW-Manifest-21 completing a session drops the pending count by one', () => {
    const a = item({ slots: [slot('a', 360), slot('b', 720)] });
    expect(pendingCount([a], [], D)).toBe(2);
    expect(pendingCount([a], [done(a, a.slots[0])], D)).toBe(1);
  });

  it('GROW-Manifest-12 tiles group two manifestations at the same time', () => {
    const a = item({ slots: [slot('a', 390)] });
    const b = item({ slots: [slot('b', 390)] });
    const tiles = tilesOf([a, b], [], D);
    expect(tiles).toHaveLength(1);
    expect(tiles[0].sessions).toHaveLength(2);
    expect(nextPending([a, b], [], D)?.m.id).toBe(a.id);
  });

  it('GROW-Manifest-10 best streak finds the longest run', () => {
    expect(bestOf(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-07'])).toBe(3);
    expect(bestOf([])).toBe(0);
  });
});

describe('GROW session rules', () => {
  it('GROW-ManifestSession-01 Read needs the switch', () => {
    expect(modeMet('Read', { read: false, heard: true })).toBe(false);
    expect(modeMet('Read', { read: true, heard: false })).toBe(true);
  });
  it('GROW-ManifestSession-02 Listen needs the recording heard', () => {
    expect(modeMet('Listen', { read: true, heard: false })).toBe(false);
    expect(modeMet('Listen', { read: false, heard: true })).toBe(true);
  });
  it('GROW-ManifestSession-03 Both needs both', () => {
    expect([modeMet('Both', { read: true, heard: false }), modeMet('Both', { read: false, heard: true }), modeMet('Both', { read: true, heard: true })]).toEqual([false, false, true]);
  });

  it('GROW-ManifestSession-06 playing 40 percent then dragging to the end does not count as heard', () => {
    let h = newHeard();
    h = creditHeard(h, 0, 0, true);
    for (let s = 1; s <= 40; s++) h = creditHeard(h, s, s * 1000, true);
    h = creditHeard(h, 100, 41_000, true);
    expect(isHeard(h, 100)).toBe(false);
  });

  it('GROW-ManifestSession-07 playing 91 percent in real time counts as heard', () => {
    let h = newHeard();
    h = creditHeard(h, 0, 0, true);
    for (let s = 1; s <= 91; s++) h = creditHeard(h, s, s * 1000, true);
    expect(isHeard(h, 100)).toBe(true);
  });

  it('GROW-ManifestSession-06 pausing does not credit and an unknown length never counts', () => {
    let h = creditHeard(newHeard(), 0, 0, true);
    h = creditHeard(h, 5, 5000, false);
    expect(h.credited).toBe(0);
    expect(isHeard({ credited: 99, last: 0, lastAt: 0 }, 0)).toBe(false);
  });
});

describe('GROW ping text and labels', () => {
  it('GROW-ManifestPing-03 the tail line is true for one left, many left and none left', () => {
    expect(pingTail(1)).toBe('Finish this one and your flame lights up.');
    expect(pingTail(3)).toBe('2 more after this one today.');
    expect(pingTail(0)).toBe('Flame is lit. Say it again if you like.');
  });

  it('GROW-Manifest-12 two sessions make one title and one session keeps the plain title', () => {
    expect(manifestPingText([{ text: 'I am a' }, { text: 'I am b' }], 2).title).toBe('Manifest time. 2 sessions');
    expect(manifestPingText([{ text: 'I am a' }], 2)).toMatchObject({ title: 'Manifest time', body: 'I am a' });
  });

  it('GROW-ManifestAdd-07 "I am calm" and "calm" give the same statement, and line breaks collapse', () => {
    expect(statementOf('I am calm')).toBe('I am calm');
    expect(statementOf('calm')).toBe('I am calm');
    expect(statementOf('calm\nand   ready')).toBe('I am calm and ready');
  });

  it('MANIFEST-SCRIPT-01 a script written as sentences keeps its own start, even if saved with "I am" in front', () => {
    const script = 'Thank you, Shiv ji. Thank you, Hanuman ji. Your blessings guide every step I take.';
    expect(statementOf(script)).toBe(script);
    expect(statementOf(`I am ${script}`)).toBe(script);
    expect(statementOf('I love my life')).toBe('I love my life');
    expect(statementOf('My home is full of peace.')).toBe('My home is full of peace.');
    expect(statementOf('I am Raghav')).toBe('I am Raghav');
    expect(statementOf('grateful. I love my life.')).toBe('I am grateful. I love my life.');
  });

  it('GROW-ManifestAdd-08 the title comes from the statement', () => {
    expect(titleFrom('strong, calm.')).toBe('Strong, calm');
  });

  it('GROW-ManifestAdd-01 the default time is the next round hour, or 7 am after 9 pm', () => {
    expect(defaultTime(10 * 60 + 20)).toBe(11 * 60);
    expect(defaultTime(21 * 60 + 5)).toBe(7 * 60);
  });

  it('GROW-ManifestAdd-05 the suggestion skips times already used', () => {
    expect(suggestTime([17 * 60], 16 * 60)).toBe(18 * 60);
  });

  it('GROW-Manifest-20 parts of the day name the tile', () => {
    expect([390, 780, 1080, 1320].map(partOfDay)).toEqual(['Morning', 'Afternoon', 'Evening', 'Night']);
  });

  it('GROW-Manifest-10 manifested for N days reads in days, months and years', () => {
    expect([5, 210, 365].map(manifestedLine)).toEqual(['Manifested for 5 days', 'Manifested for 7 months', 'Manifested for 1 year']);
  });

  it('GROW-VisionBoard-14 picture counts have a singular, none and a filtered form', () => {
    expect([picturesLine(1, 1), picturesLine(12, 12), picturesLine(0, 0), picturesLine(3, 12)]).toEqual(['1 picture', '12 pictures', 'No pictures', '3 of 12 pictures']);
  });

  it('GROW-VisionBoard-16 tile heights follow the aspect ratio and ignore other pictures', () => {
    const [sq, portrait, wide] = [tileHeight(100, 100), tileHeight(300, 400), tileHeight(1600, 900)];
    expect(portrait).toBeGreaterThan(sq);
    expect(wide).toBeLessThan(sq);
    expect(tileHeight(300, 400)).toBe(portrait);
  });

  it('GROW-Manifest-19 describe names the time count', () => {
    const a = item({ slots: [slot('a', 390)] });
    expect(describeItem(a, () => '6:30 am')).toBe('6:30 am only. Text');
  });
});
