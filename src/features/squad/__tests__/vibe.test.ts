// The friend-group layer on Squad: sticker colors, the spoke ring, birthday chips, who to ping.
import { HERO } from '@/theme';
import { bdayChip, mix, pingLine, pingPick, ringColor, spokeFrac, tintOf, warmth, relTabs } from '../vibe';
import type { CallLog, Person } from '../store';

const TODAY = '2026-12-10';
const DAY = 864e5;
const at = (daysAgo: number) => Date.parse(`${TODAY}T12:00:00Z`) - daysAgo * DAY;
const p = (id: string, o: Partial<Person> = {}): Person => ({ id, name: id, rel: 'Friend', everyDays: 14, createdAt: 0, updatedAt: 0, deletedAt: null, ...o }) as Person;
const call = (personId: string, daysAgo: number): CallLog => ({ id: `${personId}${daysAgo}`, personId, at: at(daysAgo), source: 'manual', createdAt: 0, updatedAt: 0, deletedAt: null }) as CallLog;

describe('sticker tint', () => {
  it('SQUAD-Vibe-01 the same name always gets the same color, from the hero set', () => {
    expect(tintOf('Asha')).toBe(tintOf('  asha '));
    expect(Object.values(HERO)).toContain(tintOf('Asha'));
    expect(new Set(['Asha', 'Kabir', 'Nani', 'Papa', 'Rohan', 'Mo', 'Bo', 'Kit'].map(tintOf)).size).toBeGreaterThan(2);
  });
});

describe('spoke ring', () => {
  it('SQUAD-Vibe-02 fills with the share of the gap that has gone by, capped at 1', () => {
    expect(spokeFrac(0, 14)).toBe(0);
    expect(spokeFrac(7, 14)).toBe(0.5);
    expect(spokeFrac(40, 14)).toBe(1);
  });
  it('SQUAD-Vibe-03 never spoke counts as full, and no gap compares against a month', () => {
    expect(spokeFrac(null, 14)).toBe(1);
    expect(spokeFrac(15, null)).toBe(0.5);
  });
  it('SQUAD-Vibe-04 runs from green to tomato', () => {
    expect(ringColor(0)).toBe('#3fbf7f');
    expect(ringColor(1)).toBe(HERO.pop);
    expect(ringColor(0.5)).not.toBe(ringColor(0));
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});

describe('birthday chip', () => {
  it('SQUAD-Vibe-05 counts down inside a month and is hot inside a week', () => {
    expect(bdayChip({ d: 10, m: 11 }, TODAY)).toEqual({ label: 'Birthday today', hot: true });
    expect(bdayChip({ d: 11, m: 11 }, TODAY)).toEqual({ label: 'Birthday tomorrow', hot: true });
    expect(bdayChip({ d: 20, m: 11 }, TODAY)).toEqual({ label: 'Birthday in 10 days', hot: false });
    expect(bdayChip({ d: 20, m: 5 }, TODAY)).toBeNull();
  });
});

describe('who to ping', () => {
  it('SQUAD-Vibe-06 nobody is due, nobody to ping', () => {
    expect(pingPick([p('Asha')], [call('Asha', 2)], TODAY)).toBeNull();
    expect(pingPick([p('Asha', { everyDays: null })], [], TODAY)).toBeNull();
  });
  it('SQUAD-Vibe-07 the most overdue wins, a number breaks a tie, deleted people are skipped', () => {
    const a = p('Asha', { phone: '+971501234567' });
    const b = p('Bo', { phone: '+971501234568' });
    const k = p('Kit');
    const gone = p('Zed', { deletedAt: 5 });
    const calls = [call('Asha', 20), call('Bo', 30), call('Kit', 30), call('Zed', 99)];
    expect(pingPick([a, b, k, gone], calls, TODAY)).toMatchObject({ person: { id: 'Bo' }, daysLate: 16, since: 30 });
    expect(pingPick([k, b], calls, TODAY)?.person.id).toBe('Bo');
  });
  it('SQUAD-Vibe-08 never spoke counts as due today with no days late', () => {
    expect(pingPick([p('Asha')], [], TODAY)).toMatchObject({ person: { id: 'Asha' }, daysLate: 0, since: null });
  });
  it('SQUAD-Vibe-09 the line has no em dash and names the person', () => {
    for (const since of [null, 0, 3, 30, 200]) {
      const line = pingLine('Asha Rao', since);
      expect(line).toContain('Asha');
      expect(line).not.toMatch(/[—–]/);
    }
  });
});

describe('warmth', () => {
  it('SQUAD-Vibe-10 family is the warmest, work the coolest', () => {
    expect(warmth('Family')).toBeGreaterThan(warmth('Friend'));
    expect(warmth('Friend')).toBeGreaterThan(warmth('Work'));
  });
});

describe('relTabs', () => {
  it('SQUAD-Vibe-20 All first, then each kind you have, with counts; none when everyone is one kind', () => {
    expect(relTabs([{ rel: 'Friend' }, { rel: 'Family' }, { rel: 'Friend' }, { rel: 'Work' }])).toEqual([
      { key: 'All', label: 'All', n: 4 },
      { key: 'Friend', label: 'Friends', n: 2 },
      { key: 'Family', label: 'Family', n: 1 },
      { key: 'Work', label: 'Work', n: 1 },
    ]);
    expect(relTabs([{ rel: 'Friend' }, { rel: 'Friend' }])).toEqual([]);
    expect(relTabs([])).toEqual([]);
  });
});
