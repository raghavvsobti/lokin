import { atMin } from '../../lib/time';
import { dateTimeFromInput, dateTimeToInput, monthFromInput, monthToInput, timeFromInput, timeToInput } from '../picker-codec';

describe('web picker input codecs', () => {
  it('writes and reads a time of day as HH:MM', () => {
    expect(timeToInput(390)).toBe('06:30');
    expect(timeToInput(null)).toBe('');
    expect(timeFromInput('07:15', 1)).toBe(435);
    expect(timeFromInput('07:13', 5)).toBe(435);
    expect(timeFromInput('', 1)).toBeNull();
    expect(timeFromInput('nonsense', 1)).toBeNull();
  });

  it('writes and reads a month as YYYY-MM', () => {
    expect(monthToInput({ y: 2028, m: 3 })).toBe('2028-03');
    expect(monthToInput(null)).toBe('');
    expect(monthFromInput('2028-03')).toEqual({ y: 2028, m: 3 });
    expect(monthFromInput('2028-13')).toBeNull();
    expect(monthFromInput('')).toBeNull();
  });

  it('writes and reads date and time as YYYY-MM-DDTHH:MM in the active zone', () => {
    const at = atMin('2026-12-24', 1140);
    expect(dateTimeToInput(at)).toBe('2026-12-24T19:00');
    expect(dateTimeToInput(null)).toBe('');
    expect(dateTimeFromInput('2026-12-24T19:00')).toBe(at);
    expect(dateTimeFromInput('2026-12-24')).toBeNull();
  });
});
