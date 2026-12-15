import '@/features';
import { useTestClock } from '../../../../test/clock';
import { now } from '@/lib/time';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { atMin, addDays } from '@/lib/time';

import { useNudges } from '@/features/nudges/store';
import { lookup } from '../list';
import { planWords, shortMean } from '../planners';
import { create } from '@/lib/record';
import { useWords, type WordDrop } from '../store';

const TZ = 'Asia/Dubai';
const DAY = '2026-12-11';
const clock = (day: string, min: number) => atMin(day, min, TZ);
const all = () => planWords({ words: useWords.getState(), settings: useSettings.getState(), nudges: useNudges.getState() }, now())
  .map((p) => ({ ...p, at: (p.when as { at: number }).at }))
  .sort((a, b) => a.at - b.at);
const today = () => all().filter((p) => p.key.endsWith(DAY));
const mean = (w: string) => shortMean(lookup(w)!.mean);
const firstWords = () => useWords.getState().drops.find((d) => d.day === DAY)!.words.map((w) => w.word);

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${DAY}T08:00`, TZ);
  useWords.getState().planAhead(DAY);
});

describe('vocabulary reminders', () => {
  it('VOCAB-01 default is 3 a day: 10:00, 2:30 pm and 7:00 pm with the right words', () => {
    expect(useNudges.getState().wordTimes).toBe(3);
    const [a, b, c] = today();
    const [w1, w2] = firstWords();
    expect(today().map((p) => p.at)).toEqual([600, 870, 1140].map((m) => clock(DAY, m)));
    expect([a.key, b.key, c.key]).toEqual([`words:drop:${DAY}`, `words:s2:${DAY}`, `words:s3:${DAY}`]);
    expect([a.title, a.body]).toEqual([`Today's word: ${w1}`, mean(w1)]);
    expect([b.title, b.body]).toEqual([`Remember ${w1}?`, `It means: ${mean(w1)}`]);
    expect([c.title, c.body]).toEqual([`Use ${w2} in a sentence today`, mean(w2)]);
    expect(today().every((p) => p.to === 'Words')).toBe(true);
  });

  it('VOCAB-02 with 4: four pings at the four times, the fourth is the check', () => {
    useNudges.getState().setWordTimes(4);
    const ps = today();
    expect(ps.map((p) => p.at)).toEqual([540, 780, 1020, 1230].map((m) => clock(DAY, m)));
    const w3 = firstWords()[2];
    expect(ps[3].title).toBe(`Quick check: what does ${w3} mean?`);
    expect(ps[3].body).toBe('Tap to see the meaning.');
    expect(ps[3].to).toBe('Words');
  });

  it('VOCAB-03 with 1: exactly the old single drop and copy', () => {
    useNudges.getState().setWordTimes(1);
    expect(all()).toHaveLength(7);
    const [p] = today();
    expect(p.at).toBe(clock(DAY, useWords.getState().prefs.dropMin));
    expect(p.title).toBe("Today's word is waiting");
    expect(p.body).toBe(firstWords().slice(0, 2).join(', ') + ' and ' + firstWords()[2]);
  });

  it('VOCAB-04 a handled word: the first slot is gone, the repeats still fire', () => {
    firstWords().forEach((w) => useWords.getState().handle(DAY, w, 'new'));
    expect(today().map((p) => p.key)).toEqual([`words:s2:${DAY}`, `words:s3:${DAY}`]);
  });

  it('VOCAB-05 a slot inside quiet hours is dropped, the others stay', () => {
    useSettings.setState({ quietOn: true, quietFromMin: 840, quietToMin: 900 });
    expect(today().map((p) => p.key)).toEqual([`words:drop:${DAY}`, `words:s3:${DAY}`]);
  });

  it('VOCAB-06 repeats are planned for 3 days only, the first slot for 7', () => {
    const ps = all();
    expect(ps.filter((p) => p.key.startsWith('words:drop:'))).toHaveLength(7);
    const repeats = ps.filter((p) => !p.key.startsWith('words:drop:'));
    expect([...new Set(repeats.map((p) => p.key.slice(-10)))]).toEqual([DAY, addDays(DAY, 1), addDays(DAY, 2)]);
  });

  it('VOCAB-07 slots already past today are not planned', () => {
    useTestClock(`${DAY}T15:00`, TZ);
    expect(today().map((p) => p.key)).toEqual([`words:s3:${DAY}`]);
  });

  it('VOCAB-08 a day with two words rotates them across the slots', () => {
    useNudges.getState().setWordTimes(4);
    useWords.getState().setPrefs({ perDay: 2 });
    useWords.setState({ drops: [] });
    useWords.getState().planAhead(DAY);
    const [w1, w2] = firstWords();
    const t = today();
    expect(firstWords()).toHaveLength(2);
    expect(t[1].title).toBe(`Remember ${w1}?`);
    expect(t[2].title).toBe(`Use ${w2} in a sentence today`);
    expect(t[3].title).toBe(`Quick check: what does ${w1} mean?`);
  });

  it('VOCAB-09 a day with nothing open and no words gets no pings', () => {
    useWords.setState({ drops: [create<WordDrop>({ day: DAY, words: [] })], bank: [], known: [] });
    useWords.getState().setPrefs({ perDay: 0 });
    expect(all()).toEqual([]);
  });

  it('VOCAB-12 a drop with no words does not throw and the next day is still planned', () => {
    const tomorrow = addDays(DAY, 1);
    useWords.setState({ drops: [create<WordDrop>({ day: DAY, words: [] }), create<WordDrop>({ day: tomorrow, words: [{ word: 'Laconic', handled: null }] })] });
    expect(() => all()).not.toThrow();
    expect(all().filter((p) => p.key.endsWith(DAY))).toEqual([]);
    expect(all().filter((p) => p.key.endsWith(tomorrow))).toHaveLength(3);
  });

  it('VOCAB-13 the check opens WordCheck only for a bank word that is due', () => {
    useNudges.getState().setWordTimes(4);
    const w3 = firstWords()[2];
    useWords.getState().toggleSave(w3);
    let p = today()[3] as ReturnType<typeof all>[number];
    expect([p.to, p.body]).toEqual(['WordCheck', 'Tap to see if you got it.']);
    useWords.setState((s) => ({ bank: s.bank.map((b) => ({ ...b, dueDay: addDays(DAY, 5) })) }));
    p = all().find((x) => x.key === `words:s4:${DAY}`)!;
    expect([p.to, p.body]).toEqual(['Words', 'Tap to see the meaning.']);
  });

  it('VOCAB-14 a slot at or before where slot 1 moved to is dropped', () => {
    useSettings.setState({ quietOn: true, quietFromMin: 540, quietToMin: 870 });
    expect(today().map((p) => p.at)).toEqual([clock(DAY, 870), clock(DAY, 1140)]);
    useSettings.setState({ quietOn: true, quietFromMin: 570, quietToMin: 900 });
    expect(today().map((p) => p.at)).toEqual([clock(DAY, 900), clock(DAY, 1140)]);
  });

  it('VOCAB-15 the first slot names the first open word', () => {
    const [w1, w2] = firstWords();
    useWords.getState().handle(DAY, w1, 'knew');
    const p = today()[0];
    expect(p.key).toBe(`words:drop:${DAY}`);
    expect(p.title).toBe(`Today's word: ${w2}`);
    expect(p.body).toBe(mean(w2));
  });

  it('VOCAB-11 a long meaning stops cleanly at a word end', () => {
    const s = shortMean('Aaaa bbbb cccc dddd eeee ffff gggg hhhh iiii jjjj kkkk llll mmmm nnnn oooo pppp qqqq rrrr ssss tttt.');
    expect(s.length).toBeLessThanOrEqual(90);
    expect(s.endsWith('ssss') || s.endsWith('rrrr')).toBe(true);
  });
});
