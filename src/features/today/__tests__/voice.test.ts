import { dayStory, greet, partOfDay } from '../voice';

describe('partOfDay', () => {
  it.each([[0, 'night'], [299, 'night'], [300, 'morning'], [719, 'morning'], [720, 'afternoon'], [1019, 'afternoon'], [1020, 'evening'], [1259, 'evening'], [1260, 'night'], [1439, 'night']])('%i is %s', (m, p) => {
    expect(partOfDay(m)).toBe(p);
  });
});

describe('greet', () => {
  it('uses the name and the part of the day', () => {
    expect(greet(8 * 60, 'Mina', 0).head).toBe('Morning, Mina.');
    expect(greet(14 * 60, 'Mina', 0).head).toBe('Afternoon, Mina.');
    expect(greet(19 * 60, 'Mina', 0).head).toBe('Evening, Mina.');
  });
  it('drops the name when there is none', () => {
    expect(greet(8 * 60, '', 0).head).toBe('Morning.');
  });
  it('asks the small hours what they are doing', () => {
    expect(greet(2 * 60, 'Mina', 0).head).toBe('Still up, Mina?');
  });
  it('rotates the second line with the seed and never repeats the head', () => {
    const a = greet(8 * 60, 'Mina', 0).line;
    const b = greet(8 * 60, 'Mina', 1).line;
    expect(a).not.toBe(b);
    expect(a).not.toMatch(/—/);
  });
});

describe('dayStory', () => {
  const base = { done: 0, total: 5, lit: false, target: 3 as const, part: 'morning' as const };
  it('has a line for an empty day', () => {
    expect(dayStory({ ...base, total: 0 }).line).toBe('Nothing scheduled. Suspicious, but fine.');
  });
  it('says how many ticks light the flame', () => {
    expect(dayStory(base).line).toBe('Tick 3 and the flame lights.');
    expect(dayStory({ ...base, done: 2 }).line).toBe('1 more and the flame lights.');
  });
  it('says the rest is a bonus once lit', () => {
    expect(dayStory({ ...base, done: 3, lit: true }).line).toBe('Flame is lit. The rest is a bonus.');
  });
  it('celebrates a full day', () => {
    expect(dayStory({ ...base, done: 5, lit: true }).line).toBe('All 5 done. Go be unproductive.');
  });
  it('counts to the end when the target is all', () => {
    expect(dayStory({ ...base, target: 'all', done: 4 }).line).toBe('1 more and the flame lights.');
  });
  it('is gentler at night with nothing done', () => {
    expect(dayStory({ ...base, part: 'night' }).line).toBe('Nothing yet. Tick 3 and the flame lights.');
  });
});
