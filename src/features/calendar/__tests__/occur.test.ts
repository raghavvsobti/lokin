import { atMin, minOf } from '@/lib/time';
import { setLocale } from '../../../../test/mocks';
import { useTestClock } from '../../../../test/clock';
import { displayTime, eventDaysInMonth, occurrenceInstant, occurrencesInRange } from '../occur';
import { fmtTime, firstWeekday, headingDay, monthTitle, spokenDay, weekdayLetters } from '../format';

const ev = (o: Partial<Parameters<typeof occurrencesInRange>[0]>) => ({ date: '2026-01-31', repeat: 'Never' as const, exdates: [] as string[], ...o });

describe('occurrencesInRange', () => {
  it('SQUAD-Calendar-13 a monthly event on the 31st lands on the last day of shorter months', () => {
    const e = ev({ repeat: 'Every month' });
    expect(occurrencesInRange(e, '2026-04-01', '2026-04-30')).toEqual(['2026-04-30']);
    expect(occurrencesInRange(e, '2026-02-01', '2026-06-30')).toEqual(['2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30']);
    expect(occurrencesInRange(e, '2028-02-01', '2028-02-29')).toEqual(['2028-02-29']);
  });

  it('SQUAD-Calendar-14 a yearly 29 February event falls on 28 February in a common year', () => {
    const e = ev({ date: '2028-02-29', repeat: 'Every year' });
    expect(occurrencesInRange(e, '2027-01-01', '2027-12-31')).toEqual([]);
    expect(occurrencesInRange(e, '2029-01-01', '2029-12-31')).toEqual(['2029-02-28']);
    expect(occurrencesInRange(e, '2032-01-01', '2032-12-31')).toEqual(['2032-02-29']);
  });

  it('SQUAD-Calendar-14 an event never shows before its first day', () => {
    const e = ev({ date: '2028-02-29', repeat: 'Every year' });
    expect(occurrencesInRange(e, '2027-02-01', '2027-03-01')).toEqual([]);
    expect(occurrencesInRange(ev({ date: '2026-12-20', repeat: 'Every day' }), '2026-12-18', '2026-12-21')).toEqual(['2026-12-20', '2026-12-21']);
  });

  it('SQUAD-Calendar-15 a weekly event with an exdate loses that day', () => {
    const e = ev({ date: '2026-12-07', repeat: 'Every week', exdates: ['2026-12-14'] });
    expect(occurrencesInRange(e, '2026-12-01', '2026-12-31')).toEqual(['2026-12-07', '2026-12-21', '2026-12-28']);
  });

  it('weekly counts from the first day, not from the range start', () => {
    const e = ev({ date: '2026-12-09', repeat: 'Every week' });
    expect(occurrencesInRange(e, '2026-12-10', '2026-12-24')).toEqual(['2026-12-16', '2026-12-23']);
  });

  it('a single event and an empty or reversed range', () => {
    expect(occurrencesInRange(ev({ date: '2026-12-14' }), '2026-12-01', '2026-12-31')).toEqual(['2026-12-14']);
    expect(occurrencesInRange(ev({ date: '2026-12-14' }), '2026-12-15', '2026-12-31')).toEqual([]);
    expect(occurrencesInRange(ev({ date: '2026-12-14' }), '2026-12-31', '2026-12-01')).toEqual([]);
  });

  it('eventDaysInMonth takes a 0 based month for older readers', () => {
    expect(eventDaysInMonth(ev({ date: '2026-12-14' }), 2026, 11)).toEqual(['2026-12-14']);
  });

  it('every day over a year stays fast and complete', () => {
    expect(occurrencesInRange(ev({ date: '2026-01-01', repeat: 'Every day' }), '2026-01-01', '2026-12-31')).toHaveLength(365);
  });
});

describe('time zones', () => {
  it('SQUAD-Calendar-18 02:30 on a spring forward day is 03:30 local', () => {
    const at = occurrenceInstant({ time: 150, tz: 'America/New_York' }, '2027-03-14')!;
    expect(minOf(at, 'America/New_York')).toBe(210);
  });

  it('SQUAD-Calendar-19 01:30 on a fall back day is the first 01:30', () => {
    const at = occurrenceInstant({ time: 90, tz: 'America/New_York' }, '2027-11-07')!;
    expect(at).toBe(Date.UTC(2027, 10, 7, 5, 30));
  });

  it('an all day event has no instant', () => {
    expect(occurrenceInstant({ time: null, tz: null }, '2026-12-14')).toBeNull();
  });

  it('SQUAD-Calendar-20 a Kolkata flight shows London time and keeps Mumbai time in the sub line', () => {
    const d = displayTime({ time: 440, tz: 'Asia/Kolkata' }, '2026-12-14', 'Europe/London')!;
    expect(d.time).toBe('1:50 am');
    expect(d.sub).toBe('7:20 am Mumbai time');
  });

  it('an event in the phone zone has no sub line', () => {
    expect(displayTime({ time: 440, tz: 'Asia/Kolkata' }, '2026-12-14', 'Asia/Kolkata')).toEqual({ time: '7:20 am' });
    expect(displayTime({ time: null, tz: null }, '2026-12-14')).toBeNull();
  });

  it('a floating event keeps its clock time in the active zone', () => {
    useTestClock('2026-12-10T09:00', 'Asia/Kolkata');
    expect(occurrenceInstant({ time: 600, tz: null }, '2026-12-14')).toBe(atMin('2026-12-14', 600, 'Asia/Kolkata'));
  });
});

describe('locale', () => {
  it('SQUAD-Calendar-16 the first weekday follows the phone', () => {
    setLocale({ languageTag: 'en-US', regionCode: 'US', firstWeekday: 1 });
    expect(firstWeekday()).toBe(6);
    expect(weekdayLetters()[0]).toBe('S');
    setLocale({ languageTag: 'en-GB', regionCode: 'GB', firstWeekday: 2 });
    expect(firstWeekday()).toBe(0);
    expect(weekdayLetters()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('SQUAD-Calendar-17 a 24 hour phone shows 19:30', () => {
    setLocale({ uses24hourClock: true });
    expect(fmtTime(19 * 60 + 30)).toBe('19:30');
    setLocale({ uses24hourClock: false });
    expect(fmtTime(19 * 60 + 30)).toBe('7:30 pm');
  });

  it('day words follow the locale', () => {
    setLocale({ languageTag: 'en-IN', regionCode: 'IN' });
    expect(headingDay('2026-12-14')).toBe('Mon, 14 December');
    expect(spokenDay('2026-12-11')).toBe('Friday 11 December');
  });

  it('the month title shows the year away from this year and in January and December', () => {
    setLocale({ languageTag: 'en-IN', regionCode: 'IN' });
    expect(monthTitle('2026-12-01', '2026-12-10')).toBe('December 2026');
    expect(monthTitle('2026-07-01', '2026-12-10')).toBe('July');
    expect(monthTitle('2026-01-01', '2026-12-10')).toBe('January 2026');
    expect(monthTitle('2027-02-01', '2026-12-10')).toBe('February 2027');
  });
});
