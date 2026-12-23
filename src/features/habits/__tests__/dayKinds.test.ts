import { empty as emptyHabits } from '../store';
import { needIn, withNeed } from '../dayPlan';
import { callee, senseOf, suggestPlan } from '../sense';
import { dayInfo, habitCell, habitStreak, mainStreak, refreshSnapshot, snapshotDay, type Hist } from '../streak';
import { easePhases, phases } from '../span';
import type { Habit, Modes } from '../types';
import { nameDays } from '@/features/today/store';
import { addDays, type Day } from '@/lib/time';

const D = '2026-03-10' as Day;
const T = [true, true, true, true, true, true, true];
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, name: id, short: id, time: 600, days: T, pauseIn: [], counts: true, icon: 'Leaf', order: 0, activeFrom: '2026-01-01', flameFrom: '2026-01-01', archivedAt: null, createdAt: 0, updatedAt: 0, deletedAt: null, ...over }) as Habit;
const tick = (habitId: string, day: Day) => ({ id: `${habitId}${day}`, habitId, day, at: 0, createdAt: 0, updatedAt: 0, deletedAt: null }) as never;
const hist = (habits: Habit[], ticks: [string, Day][] = []): Hist => ({ ...emptyHabits(), target: 'all', habits, ticks: ticks.map(([h, d]) => tick(h, d)) }) as unknown as Hist;

describe('GRIND-DayPlan what a kind of day asks', () => {
  it('GRIND-DayPlan-01 an optional habit left open keeps the day lit and its own streak', () => {
    const y = addDays(D, -1);
    const read = habit('read', { easyIn: ['Fasting'] });
    const d = hist([habit('pray'), read], [['pray', D], ['pray', y], ['read', y], ['pray', addDays(D, -2)], ['read', addDays(D, -2)]]);
    const fast: Modes = { [D]: 'Fasting' };
    expect(dayInfo(d, D, {}).state).toBe('open');
    expect(dayInfo(d, D, fast)).toMatchObject({ state: 'lit', planned: ['pray', 'read'], optional: ['read'], needed: 1 });
    const next = addDays(D, 1);
    expect(habitStreak(d, read, fast, next)).toBe(2);
    expect(habitStreak(d, read, {}, next)).toBe(0);
    expect(habitCell(d, read, D, fast, next)).toMatchObject({ missed: false, fill: false });
    expect(mainStreak(d, fast, next).n).toBe(3);
  });

  it('GRIND-DayPlan-02 a day with only optional ones rests when left open and lights when done', () => {
    const only = [habit('read', { easyIn: ['Holiday'] })];
    const off: Modes = { [D]: 'Holiday' };
    expect(dayInfo(hist(only), D, off).state).toBe('rest');
    expect(dayInfo(hist(only, [['read', D]]), D, off).state).toBe('lit');
  });

  it('GRIND-DayPlan-03 a closed day remembers what was optional, even after the plan changes', () => {
    const d = hist([habit('pray'), habit('read', { easyIn: ['Fasting'] })], [['pray', D]]);
    const snap = snapshotDay(d, D, { [D]: 'Fasting' }, 1);
    expect(snap).toMatchObject({ optional: ['read'], state: 'lit' });
    const later = { ...d, habits: d.habits.map((h) => ({ ...h, easyIn: [] })), snapshots: [snap] } as Hist;
    expect(dayInfo(later, D, {}).state).toBe('lit');
    expect(refreshSnapshot(later, snap, 2).state).toBe('lit');
  });

  it('GRIND-DayPlan-04 setting one kind of day leaves the others alone, and a normal day is never off', () => {
    const p = withNeed({ pauseIn: ['Sick'], easyIn: ['Travel'] }, 'Travel', 'Off');
    expect(p).toEqual({ pauseIn: ['Sick', 'Travel'], easyIn: [] });
    expect(withNeed(p, 'Normal', 'Off')).toEqual(p);
    expect(needIn(withNeed(p, 'Normal', 'Optional'), 'Normal')).toBe('Optional');
  });

  it('GRIND-DayPlan-05 an optional stop whose time passed is not missed', () => {
    const l = [habit('a'), habit('b')];
    const p = easePhases(phases(l, new Set(), 1200), new Set(['b']));
    expect([p.get('a'), p.get('b')]).toEqual(['missed', 'later']);
  });
});

describe('GRIND-Sense what a habit is', () => {
  it('GRIND-Sense-01 reads the name', () => {
    const cases: [string, string][] = [['Back home', 'arrive'], ['Wake up', 'wake'], ['Office', 'work'], ['Call Mom (Night)', 'call'], ['Birds feed', 'feed'], ['Pooja', 'pray'], ['Gym', 'gym'], ['Read 10 pages', 'read'], ['Vitamins', 'medicine'], ['Homework', 'other'], ['Call home', 'call'], ['Clean bedroom', 'clean'], ['Tea & walk', 'other']];
    expect(cases.map(([n]) => [n, senseOf(n)])).toEqual(cases);
    expect(senseOf('Reset', 'reaching home from work')).not.toBe('other');
    expect(callee('Call Mom (Night)')).toBe('Mom');
  });

  it('GRIND-Sense-02 suggests a fair plan', () => {
    expect(suggestPlan('Office').off).toContain('Holiday');
    expect(suggestPlan('Gym').easy).toContain('Fasting');
    expect(suggestPlan('Medicine')).toEqual({ off: [], easy: [] });
  });
});

describe('TODAY-DayKind naming days from the calendar', () => {
  const none = { modeDays: {}, autoDays: {}, ownDays: [] };
  it('TODAY-DayKind-01 names a fast, follows a moved one, and never overrides you', () => {
    const f = addDays(D, 3);
    const a = nameDays(none, D, (d) => (d === f ? 'Fasting' : null))!;
    expect(a.modeDays).toEqual({ [f]: 'Fasting' });
    expect(nameDays({ ...none, ...a }, D, (d) => (d === f ? 'Fasting' : null))).toBeNull();
    expect(nameDays({ ...none, ...a }, D, () => null)).toEqual({ modeDays: {}, autoDays: {} });
    expect(nameDays({ ...none, modeDays: { [f]: 'Sick' } }, D, () => 'Fasting')!.modeDays[f]).toBe('Sick');
    expect(nameDays({ ...none, ownDays: [f] }, D, () => 'Fasting')!.modeDays[f]).toBeUndefined();
  });
});
