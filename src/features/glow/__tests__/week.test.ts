import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { avgSleep, gymWeek, medsWeek, waterWeek, weekLine, weekSummary, type WeekInput } from '../week';

// Thursday 10 Dec 2026. The week runs Monday 7 Dec to Sunday 13 Dec.
const TODAY = '2026-12-10';
beforeEach(() => { useTestClock('2026-12-10T13:00:00', 'UTC'); });

const entry = (day: string, ml: number) => ({ day, ml, deletedAt: null });
const goal = () => 2000;
const dose = (medId: string, day: string, min: number, deletedAt: number | null = null) => ({ medId, at: atMin(day, min), deletedAt });
const med = (id: string, times: number[], createdDay = '2026-12-01') => ({ id, remindTimes: times, createdAt: atMin(createdDay, 0), deletedAt: null });
const empty: WeekInput = { today: TODAY, nowMin: 13 * 60, water: [], goalOn: goal, meds: [], doses: [], sessions: [], plan: [], body: [] };

describe('waterWeek', () => {
  it('GLOW-Week-01 no entries this week gives null, not zero', () => {
    expect(waterWeek([], goal, TODAY)).toBeNull();
    expect(waterWeek([entry('2026-11-30', 3000)], goal, TODAY)).toBeNull();
  });
  it('GLOW-Week-02 counts days on goal from the first logged day, and leaves today out until it is met', () => {
    const e = [entry('2026-12-08', 2000), entry('2026-12-09', 500), entry('2026-12-10', 700)];
    expect(waterWeek(e, goal, TODAY)).toEqual({ onGoal: 1, days: 2 });
    expect(waterWeek([...e, entry('2026-12-10', 1400)], goal, TODAY)).toEqual({ onGoal: 2, days: 3 });
  });
  it('GLOW-Week-03 sums several drinks a day and ignores removed ones', () => {
    const e = [entry('2026-12-09', 1000), entry('2026-12-09', 1000), { day: '2026-12-09', ml: 5000, deletedAt: 1 }, entry('2026-12-10', 100)];
    expect(waterWeek(e, goal, TODAY)).toEqual({ onGoal: 1, days: 1 });
  });
});

describe('medsWeek', () => {
  it('GLOW-Week-04 no scheduled medicine gives null', () => {
    expect(medsWeek([], [], TODAY, 780)).toBeNull();
    expect(medsWeek([med('a', [])], [dose('a', TODAY, 500)], TODAY, 780)).toBeNull();
  });
  it('GLOW-Week-05 due is every reminder time already passed, taken never passes due', () => {
    const m = [med('a', [540, 1260])];
    const d = [dose('a', '2026-12-08', 540), dose('a', '2026-12-08', 1260), dose('a', '2026-12-09', 545), dose('a', TODAY, 550)];
    // Mon 0 of 2, Tue 2 of 2, Wed 1 of 2, Thu 1 of 1 (only 09:00 has passed).
    expect(medsWeek(m, d, TODAY, 13 * 60)).toEqual({ taken: 4, due: 7 });
  });
  it('GLOW-Week-06 a medicine added mid week only counts from its first day', () => {
    expect(medsWeek([med('a', [540], '2026-12-09')], [dose('a', '2026-12-09', 540)], TODAY, 13 * 60)).toEqual({ taken: 1, due: 2 });
  });
  it('GLOW-Week-07 a dose taken early still counts today, and a taken-back dose does not', () => {
    expect(medsWeek([med('a', [1200], '2026-12-10')], [dose('a', TODAY, 600)], TODAY, 13 * 60)).toEqual({ taken: 1, due: 1 });
    expect(medsWeek([med('a', [540], '2026-12-10')], [dose('a', TODAY, 600, 5)], TODAY, 13 * 60)).toEqual({ taken: 0, due: 1 });
  });
});

describe('gymWeek', () => {
  const plan = [{ type: 'Push' }, { type: 'Pull' }, { type: 'Legs' }, { type: 'Rest' }, { type: 'Rest' }, { type: 'Rest' }, { type: 'Rest' }] as WeekInput['plan'];
  const s = (date: string, status: 'done' | 'active' | 'discarded' = 'done') => ({ date, status, deletedAt: null });
  it('GLOW-Week-08 no plan gives null', () => { expect(gymWeek([], [], TODAY)).toBeNull(); });
  it('GLOW-Week-09 done sessions this week against planned days', () => {
    expect(gymWeek([s('2026-12-07'), s('2026-12-08'), s('2026-12-06'), s('2026-12-09', 'discarded')], plan, TODAY)).toEqual({ done: 2, planned: 3 });
  });
  it('GLOW-Week-10 zero done with a plan is a real zero, not hidden', () => { expect(gymWeek([], plan, TODAY)).toEqual({ done: 0, planned: 3 }); });
});

describe('avgSleep', () => {
  const b = (day: string, sleepMin: number | null, source: 'manual' | 'health-connect' = 'manual') => ({ day, sleepMin, source, deletedAt: null });
  it('GLOW-Week-11 no manual logs gives null', () => {
    expect(avgSleep([], TODAY)).toBeNull();
    expect(avgSleep([b(TODAY, null), b('2026-12-09', 0), b('2026-12-08', 480, 'health-connect')], TODAY)).toBeNull();
  });
  it('GLOW-Week-12 averages manual nights from the last 7 days only', () => {
    expect(avgSleep([b(TODAY, 420), b('2026-12-09', 360), b('2026-12-03', 600), b('2026-12-02', 540)], TODAY)).toEqual({ min: 390, nights: 2 });
  });
});

describe('weekSummary and weekLine', () => {
  it('GLOW-Week-13 a brand new install has no summary', () => { expect(weekSummary(empty)).toBeNull(); });
  it('GLOW-Week-14 hides the stats with no data and keeps the rest, each with a bar from 0 to 1', () => {
    const r = weekSummary({ ...empty, water: [entry('2026-12-09', 2000), entry('2026-12-10', 100)] });
    expect(r?.stats.map((x) => x.key)).toEqual(['water']);
    expect(r?.stats[0]).toMatchObject({ value: '1 of 1', label: 'water days on goal', pct: 1 });
  });
  it('GLOW-Week-15 formats all four', () => {
    const r = weekSummary({
      ...empty,
      water: [entry('2026-12-09', 2000)],
      meds: [med('a', [540])], doses: [dose('a', TODAY, 540)],
      plan: [{ type: 'Push' }, { type: 'Rest' }] as WeekInput['plan'], sessions: [{ date: '2026-12-08', status: 'done', deletedAt: null }],
      body: [{ day: TODAY, sleepMin: 432, source: 'manual', deletedAt: null }],
    });
    expect(r?.stats.map((x) => [x.key, x.value, x.label])).toEqual([
      ['water', '1 of 1', 'water days on goal'],
      ['meds', '1 of 4', 'doses taken'],
      ['gym', '1 of 1', 'sessions done'],
      ['sleep', '7h 12m', 'average sleep'],
    ]);
    expect(r?.stats[3].pct).toBeCloseTo(0.9, 5);
  });
  it('GLOW-Week-16 the line reacts: great, middling, rough, and sleep first', () => {
    const stat = (pct: number, key: 'water' | 'meds' = 'water') => ({ key, label: '', value: '', pct });
    expect(weekLine([stat(1), stat(1, 'meds')])).toMatch(/target|clean|on it/i);
    expect(weekLine([stat(0.5), stat(0.6, 'meds')])).not.toBe(weekLine([stat(1), stat(1, 'meds')]));
    expect(weekLine([stat(0.1), stat(0, 'meds')])).not.toBe(weekLine([stat(0.5), stat(0.6, 'meds')]));
    expect(weekLine([stat(1), { key: 'sleep', label: '', value: '', pct: 0.5 }])).toMatch(/sleep|bed/i);
    expect(weekLine([])).toBe('');
  });
  it('GLOW-Week-17 the line has no em dash and no emoji', () => {
    for (const p of [0, 0.3, 0.5, 0.7, 0.9, 1]) expect(weekLine([{ key: 'water', label: '', value: '', pct: p }])).not.toMatch(/[—\u{1F300}-\u{1FAFF}]/u);
  });
});
