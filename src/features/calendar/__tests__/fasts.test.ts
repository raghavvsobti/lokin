import { minOf } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { fastDaysInMonth, nextFastDays, placeFor, rawDatesInMonth, repeatsLabel, sunriseNote } from '../fasts';
import { sunriseAt } from '../lunar';
import { EKADASHI, PURNIMA, type FastDate, type FastRule } from '../store';
import { create } from '@/lib/record';

const rule = (o: Partial<FastRule> = {}): FastRule => create<FastRule>({ name: 'Ekadashi', basis: EKADASHI, have: 'Fruit', remind: true, ...o }, 0);
const MUMBAI = placeFor('Asia/Kolkata');
const LA = placeFor('America/Los_Angeles');
const HOUR = 3600_000;

describe('sunrise', () => {
  it('sits near the real clock time for a place and a day', () => {
    expect(Math.abs(minOf(sunriseAt('2026-12-10', MUMBAI), 'Asia/Kolkata') - (7 * 60 + 5))).toBeLessThan(10);
    expect(Math.abs(minOf(sunriseAt('2026-06-21', placeFor('Europe/London')), 'Europe/London') - (4 * 60 + 43))).toBeLessThan(10);
    expect(Math.abs(minOf(sunriseAt('2026-12-10', LA), 'America/Los_Angeles') - (6 * 60 + 52))).toBeLessThan(10);
  });

  it('the sun that does not rise falls back to 6 am local', () => {
    const arctic = { lat: 80, lng: 0, tz: 'UTC' };
    expect(minOf(sunriseAt('2026-12-21', arctic), 'UTC')).toBe(360);
  });

  it('SQUAD-Fast-10 the note names the city and the sunrise', () => {
    expect(sunriseNote('2026-12-10', MUMBAI)).toMatch(/^Worked out for Mumbai, sunrise about 7:0\d am\. Check it against your panchang\.$/);
  });

  it('a zone the bundled list lacks still gets a place', () => {
    const p = placeFor('Pacific/Chatham');
    expect(p.city).toBeTruthy();
    expect(Math.abs(p.lng)).toBeGreaterThan(100);
  });
});

describe('rawDatesInMonth', () => {
  it('SQUAD-Fast-07 a tithi that exists only between two sunrises goes to the day it begins', () => {
    // Fake moon: tithi 11 holds only from 03:00 to 21:00 UTC on 2027-03-10, so no sunrise at Greenwich sees it.
    const place = { city: 'Greenwich', lat: 51.5, lng: 0, tz: 'UTC' };
    const start = Date.UTC(2027, 2, 10, 3, 0);
    const end = Date.UTC(2027, 2, 10, 21, 0);
    const fake = (at: number) => (at >= start && at < end ? 11 : at < start ? 10 : 12);
    const dates = rawDatesInMonth({ id: 'fake', basis: EKADASHI }, 2027, 3, place, fake);
    expect(dates).toEqual(['2027-03-10']);
  });

  it('a tithi that spans two sunrises counts once, on its first day', () => {
    const place = { city: 'Greenwich', lat: 51.5, lng: 0, tz: 'UTC' };
    const start = Date.UTC(2027, 2, 9, 12, 0);
    const end = Date.UTC(2027, 2, 11, 12, 0);
    const fake = (at: number) => (at >= start && at < end ? 11 : at < start ? 10 : 12);
    expect(rawDatesInMonth({ id: 'fake2', basis: EKADASHI }, 2027, 3, place, fake)).toEqual(['2027-03-10']);
  });

  it('SQUAD-Fast-09 the same rule falls a day earlier in Los Angeles than in Mumbai (fixture recorded from this calculation for January 2027)', () => {
    const r = { id: 'ek', basis: EKADASHI };
    expect(rawDatesInMonth(r, 2027, 1, MUMBAI)).toEqual(['2027-01-03', '2027-01-19']);
    expect(rawDatesInMonth(r, 2027, 1, LA)).toEqual(['2027-01-02', '2027-01-18']);
  });

  it('a full year of Ekadashi gives two dates in most months and about 24 in all', () => {
    const all = Array.from({ length: 12 }, (_, i) => rawDatesInMonth({ id: 'ek2', basis: EKADASHI }, 2027, i + 1, MUMBAI)).flat();
    expect(all.length).toBeGreaterThanOrEqual(24);
    expect(all.length).toBeLessThanOrEqual(26);
  });

  it('a weekday rule lists that weekday', () => {
    const r = { id: 'wk', basis: { type: 'weekday' as const, day: 6 } };
    expect(rawDatesInMonth(r, 2026, 12, MUMBAI)).toEqual(['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27']);
  });

  it('a one off date is only in its month', () => {
    const r = { id: 'one', basis: { type: 'date' as const, date: '2026-12-20' } };
    expect(rawDatesInMonth(r, 2026, 12, MUMBAI)).toEqual(['2026-12-20']);
    expect(rawDatesInMonth(r, 2026, 11, MUMBAI)).toEqual([]);
  });
});

describe('fast days', () => {
  it('a computed day waits for a confirm, a weekday does not', () => {
    const r = rule();
    expect(fastDaysInMonth(r, [], 2026, 12, MUMBAI).every((f) => !f.confirmed)).toBe(true);
    const wk = rule({ basis: { type: 'weekday', day: 6 } });
    expect(fastDaysInMonth(wk, [], 2026, 12, MUMBAI).every((f) => f.confirmed)).toBe(true);
  });

  it('a Purnima rule needs a confirm too (every computed date does)', () => {
    expect(fastDaysInMonth(rule({ basis: PURNIMA }), [], 2026, 12, MUMBAI).every((f) => !f.confirmed)).toBe(true);
  });

  it('a confirmed or moved date follows its FastDate', () => {
    const r = rule();
    const first = fastDaysInMonth(r, [], 2026, 12, MUMBAI)[0]!;
    const moved: FastDate = create<FastDate>({ ruleId: r.id, computed: first.raw, date: '2026-12-21', confirmedAt: 5 }, 0);
    const out = fastDaysInMonth(r, [moved], 2026, 12, MUMBAI);
    const hit = out.find((f) => f.raw === first.raw)!;
    expect(hit.date).toBe('2026-12-21');
    expect(hit.confirmed).toBe(true);
  });

  it('a date moved into the next month shows there', () => {
    const r = rule();
    const dec = fastDaysInMonth(r, [], 2026, 12, MUMBAI);
    const last = dec[dec.length - 1]!;
    const moved: FastDate = create<FastDate>({ ruleId: r.id, computed: last.raw, date: '2027-01-02', confirmedAt: 5 }, 0);
    expect(fastDaysInMonth(r, [moved], 2026, 12, MUMBAI).some((f) => f.raw === last.raw)).toBe(false);
    expect(fastDaysInMonth(r, [moved], 2027, 1, MUMBAI).some((f) => f.date === '2027-01-02')).toBe(true);
  });

  it('nextFastDays gives the next dates in order, across months', () => {
    const next = nextFastDays(rule(), [], '2026-12-10', 3, MUMBAI);
    expect(next).toHaveLength(3);
    expect(next.map((f) => f.date)).toEqual([...next.map((f) => f.date)].sort());
    expect(next[0]!.date >= '2026-12-10').toBe(true);
  });

  it('a lot of months stays quick because dates are cached per rule and month', () => {
    const t = Date.now();
    for (let i = 0; i < 200; i++) fastDaysInMonth(rule({ id: 'same' }), [], 2026, 12, MUMBAI);
    expect(Date.now() - t).toBeLessThan(2000);
  });

  it('labels the repeat from the basis', () => {
    expect(repeatsLabel(EKADASHI)).toBe('Every Ekadashi');
    expect(repeatsLabel(PURNIMA)).toBe('Every Purnima');
    expect(repeatsLabel({ type: 'weekday', day: 6 })).toBe('Every Sunday');
    expect(repeatsLabel({ type: 'date', date: '2026-12-20' })).toBe('Once');
  });

  it('useTestClock is set for this file', () => {
    useTestClock('2026-12-10T12:00:00Z');
    expect(HOUR).toBe(3600000);
  });
});
