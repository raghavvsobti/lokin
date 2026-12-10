import { act, renderHook } from '@testing-library/react-native';
import * as fc from 'fast-check';
import { AppState } from 'react-native';
import { useSettings } from '../settings';
import {
  activeTz, addDays, addMonths, atMin, clock, dayKey, daysInMonth, deviceTz, diffDays, eachDay, inWindow,
  isDay, isLeap, minOf, monthRange, now, parseClock, parseDay, startOfWeek, tzSupported, useDayKey, useNow,
  weekday, weekRange, yearlyDay, type Day,
} from '../time';

type TzSettings = { travelTime?: boolean; homeTz?: string | null };
const setTzSettings = (p: TzSettings) => (useSettings as unknown as { setState(p: TzSettings): void }).setState(p);
/** Makes `tz` the active zone. Jest copies process.env, so the device zone itself comes from the TZ projects. */
const useDeviceZone = (tz: string) => setTzSettings({ travelTime: false, homeTz: tz });
/** Local wall clock of an instant in a zone, as 'YYYY-MM-DD HH:MM'. */
const wall = (ms: number, tz: string) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .format(ms).replace(/ /g, ' ');

afterEach(() => {
  clock.set(null);
  setTzSettings({ travelTime: true, homeTz: null });
  jest.useRealTimers();
});

describe('FOUND-Time clock and zones', () => {
  it('FOUND-Time-19 now() follows clock.set and falls back to the real clock', () => {
    clock.set(5000);
    expect(now()).toBe(5000);
    clock.set(null);
    expect(Math.abs(now() - Date.now())).toBeLessThan(1000);
  });
  it('FOUND-Time-20 deviceTz reads the device zone', () => {
    expect(deviceTz()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  });
  it('FOUND-Time-21 activeTz follows the phone when travelTime is on, else the home zone, else the phone', () => {
    setTzSettings({ travelTime: true, homeTz: 'Asia/Dubai' });
    expect(activeTz()).toBe(deviceTz());
    setTzSettings({ travelTime: false, homeTz: 'Asia/Dubai' });
    expect(activeTz()).toBe('Asia/Dubai');
    setTzSettings({ travelTime: false, homeTz: null });
    expect(activeTz()).toBe(deviceTz());
  });
  it('FOUND-Time-22 tzSupported is true under Node and false when Intl cannot do time zones', () => {
    expect(tzSupported()).toBe(true);
    const real = Intl.DateTimeFormat;
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((l?: string | string[], o?: Intl.DateTimeFormatOptions) => {
      if (o?.timeZone) throw new RangeError('Invalid time zone');
      return new real(l, o);
    }) as unknown as typeof Intl.DateTimeFormat);
    try {
      expect(tzSupported()).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
  it('FOUND-Time-23 a foreign zone throws TZ_UNSUPPORTED when Intl lacks time zones, the device zone still works', () => {
    const real = Intl.DateTimeFormat;
    const spy = jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(((l?: string | string[], o?: Intl.DateTimeFormatOptions) => {
      if (o?.timeZone) throw new RangeError('Invalid time zone');
      return new real(l, o);
    }) as unknown as typeof Intl.DateTimeFormat);
    try {
      expect(() => atMin('2026-12-10', 0, 'Asia/Dubai')).toThrow('TZ_UNSUPPORTED');
      expect(atMin('2026-12-10', 600, deviceTz())).toBe(new Date(2026, 11, 10, 10, 0).getTime());
      const at = new Date(2026, 11, 10, 0, 5).getTime();
      expect(dayKey(at, deviceTz())).toBe('2026-12-10');
      expect(minOf(at, deviceTz())).toBe(5);
      setTzSettings({ travelTime: true });
      expect(dayKey(at)).toBe('2026-12-10');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('FOUND-Time days', () => {
  it('FOUND-Time-01 dayKey rolls over at local midnight', () => {
    useDeviceZone('Asia/Kolkata');
    clock.set(Date.UTC(2026, 11, 10, 18, 29, 59)); // 23:59:59 IST
    expect(dayKey()).toBe('2026-12-10');
    clock.set(Date.UTC(2026, 11, 10, 18, 30, 1));
    expect(dayKey()).toBe('2026-12-11');
  });
  it('FOUND-Time-24 dayKey takes an explicit zone and handles negative offsets', () => {
    const at = Date.UTC(2026, 11, 10, 3, 0);
    expect(dayKey(at, 'America/Los_Angeles')).toBe('2026-12-09');
    expect(dayKey(at, 'Asia/Kolkata')).toBe('2026-12-10');
  });
  it('FOUND-Time-02 leap day arithmetic', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });
  it('FOUND-Time-03 addMonths clamps to the end of the month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
  });
  it('FOUND-Time-04 year rollover and diffDays', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-12-25', '2027-01-01')).toBe(7);
    expect(diffDays('2027-01-01', '2026-12-25')).toBe(-7);
  });
  it('FOUND-Time-05 calendar arithmetic is the same across a spring forward day', () => {
    useDeviceZone('America/Los_Angeles');
    expect(addDays('2027-03-14', 1)).toBe('2027-03-15');
    expect(diffDays('2027-03-14', '2027-03-15')).toBe(1);
    const keys = eachDay({ from: '2027-03-12', to: '2027-03-16' });
    expect(keys).toEqual(['2027-03-12', '2027-03-13', '2027-03-14', '2027-03-15', '2027-03-16']);
    expect(new Set(keys).size).toBe(keys.length);
    expect(addDays('2027-11-06', 1)).toBe('2027-11-07');
    expect(addDays('2027-11-07', 1)).toBe('2027-11-08');
  });
  it('FOUND-Time-25 dayKey never skips or doubles a day across both DST changes', () => {
    useDeviceZone('America/Los_Angeles');
    const keys: Day[] = [];
    for (let h = 0; h < 96; h++) keys.push(dayKey(Date.UTC(2027, 2, 12, 12) + h * 3_600_000));
    expect([...new Set(keys)]).toEqual(['2027-03-12', '2027-03-13', '2027-03-14', '2027-03-15', '2027-03-16']);
    const fall: Day[] = [];
    for (let h = 0; h < 72; h++) fall.push(dayKey(Date.UTC(2027, 10, 5, 12) + h * 3_600_000));
    expect([...new Set(fall)]).toEqual(['2027-11-05', '2027-11-06', '2027-11-07', '2027-11-08']);
  });
  it('FOUND-Time-10 weekday and startOfWeek, Monday is 0', () => {
    expect(weekday('2026-12-07')).toBe(0);
    expect(weekday('2026-12-13')).toBe(6);
    expect(startOfWeek('2026-12-07', 6)).toBe('2026-12-06');
    expect(startOfWeek('2026-12-10')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-13', 6)).toBe('2026-12-13');
  });
  it('FOUND-Time-26 weekRange, monthRange and eachDay', () => {
    expect(weekRange('2026-12-10')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(weekRange('2026-12-10', 6)).toEqual({ from: '2026-12-06', to: '2026-12-12' });
    expect(monthRange('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2027-02-10')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
    expect(eachDay({ from: '2026-12-30', to: '2027-01-02' })).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(eachDay({ from: '2026-12-02', to: '2026-12-01' })).toEqual([]);
  });
  it('FOUND-Time-27 isLeap and daysInMonth follow the Gregorian rule', () => {
    expect([1900, 2000, 2024, 2026, 2100].map(isLeap)).toEqual([false, true, true, false, false]);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
    expect([1, 3, 4, 12].map((m) => daysInMonth(2026, m))).toEqual([31, 31, 30, 31]);
  });
  it('FOUND-Time-18 isDay rejects impossible dates', () => {
    expect(isDay('2027-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay('26-1-1')).toBe(false);
    expect(isDay(20260101)).toBe(false);
    expect(isDay('2026-00-10')).toBe(false);
    expect(isDay('2026-04-31')).toBe(false);
  });
  it('FOUND-Time-28 parseDay returns parts and throws on invalid input', () => {
    expect(parseDay('2026-12-09')).toEqual({ y: 2026, m: 12, d: 9 });
    expect(() => parseDay('2027-02-29')).toThrow();
    expect(() => parseDay('nope')).toThrow();
  });
  it('FOUND-Time-13 yearlyDay places Feb 29 birthdays in common years', () => {
    expect(yearlyDay(2027, 2, 29, 'feb28')).toBe('2027-02-28');
    expect(yearlyDay(2027, 2, 29, 'mar1')).toBe('2027-03-01');
    expect(yearlyDay(2028, 2, 29)).toBe('2028-02-29');
    expect(yearlyDay(2027, 2, 29)).toBe('2027-02-28');
    expect(yearlyDay(2027, 12, 25)).toBe('2027-12-25');
  });
  it('FOUND-Time-16 diffDays inverts addDays for any day from 1970 to 2100', () => {
    fc.assert(fc.property(
      fc.integer({ min: 0, max: 130 * 365 }), fc.integer({ min: -1000, max: 1000 }),
      (offset, n) => {
        const d = addDays('1970-01-01', offset);
        return diffDays(d, addDays(d, n)) === n && isDay(addDays(d, n));
      },
    ));
  });
});

describe('FOUND-Time wall clock to instant', () => {
  it('FOUND-Time-06 a time inside the spring forward gap lands after the gap', () => {
    useDeviceZone('America/Los_Angeles');
    expect(wall(atMin('2027-03-14', 150), 'America/Los_Angeles')).toBe('2027-03-14 03:30');
    expect(wall(atMin('2027-03-14', 120), 'America/Los_Angeles')).toBe('2027-03-14 03:00');
    expect(wall(atMin('2027-03-14', 119), 'America/Los_Angeles')).toBe('2027-03-14 01:59');
    expect(wall(atMin('2027-03-14', 180), 'America/Los_Angeles')).toBe('2027-03-14 03:00');
  });
  it('FOUND-Time-07 a repeated time takes its first occurrence', () => {
    useDeviceZone('America/Los_Angeles');
    const at = atMin('2027-11-07', 90);
    expect(at).toBe(Date.UTC(2027, 10, 7, 8, 30)); // 01:30 PDT = UTC-7
    expect(minOf(at)).toBe(90);
    expect(minOf(at + 3_600_000)).toBe(90); // the second 01:30
    expect(atMin('2027-11-07', 150)).toBe(Date.UTC(2027, 10, 7, 10, 30)); // 02:30 PST
  });
  it('FOUND-Time-08 southern hemisphere spring forward', () => {
    useDeviceZone('Pacific/Auckland');
    expect(wall(atMin('2027-09-26', 150), 'Pacific/Auckland')).toBe('2027-09-26 03:30');
  });
  it('FOUND-Time-09 a foreign zone resolves through Intl', () => {
    useDeviceZone('Asia/Kolkata');
    const at = atMin('2026-12-10', 0, 'Asia/Dubai');
    expect(at).toBe(Date.UTC(2026, 11, 9, 20, 0));
    expect(wall(at, 'Asia/Kolkata')).toBe('2026-12-10 01:30');
    expect(minOf(at, 'Asia/Dubai')).toBe(0);
  });
  it('FOUND-Time-29 atMin and minOf round trip over 1,440 minutes on a normal day', () => {
    useDeviceZone('Asia/Kolkata');
    for (let m = 0; m < 1440; m += 7) expect(minOf(atMin('2026-12-10', m))).toBe(m);
  });
  it('FOUND-Time-30 midnight in a zone whose offset is not whole hours, and leap day', () => {
    expect(atMin('2028-02-29', 0, 'Asia/Kolkata')).toBe(Date.UTC(2028, 1, 28, 18, 30));
    expect(atMin('2026-12-10', 0, 'Asia/Kathmandu')).toBe(Date.UTC(2026, 11, 9, 18, 15));
    expect(atMin('2026-12-10', 1439, 'UTC')).toBe(Date.UTC(2026, 11, 10, 23, 59));
  });
  it('FOUND-Time-31 midnight that does not exist in a zone that springs forward at midnight', () => {
    // Asia/Beirut springs forward at 00:00, so 00:00 does not exist that day.
    const at = atMin('2027-03-28', 0, 'Asia/Beirut');
    expect(wall(at, 'Asia/Beirut')).toBe('2027-03-28 01:00');
  });
});

describe('FOUND-Time windows and clock text', () => {
  it('FOUND-Time-11 inWindow is half open and wraps midnight', () => {
    const wrap = [1319, 1320, 0, 359, 360].map((m) => inWindow(m, 1320, 360));
    expect(wrap).toEqual([false, true, true, true, false]);
    const day = [480, 1019, 1020].map((m) => inWindow(m, 480, 1020));
    expect(day).toEqual([true, true, false]);
  });
  it('FOUND-Time-12 an empty window is never open', () => {
    for (let m = 0; m < 1440; m++) if (inWindow(m, 600, 600)) throw new Error(`open at ${m}`);
  });
  it('FOUND-Time-14 parseClock', () => {
    const cases = ['6:30 am', '6 PM', '18:30', '12:00 am', '12 pm', '25:00', '6:75', ''];
    expect(cases.map(parseClock)).toEqual([390, 1080, 1110, 0, 720, null, null, null]);
  });
  it('FOUND-Time-32 parseClock edge cases', () => {
    const cases = ['0630', '6:30am', ' 7:05 PM ', '0:00', '24:00', '13 pm', '0 am', '12:59 pm', '6:3', 'noon', '6:30 xm'];
    expect(cases.map(parseClock)).toEqual([null, 390, 1145, 0, null, null, null, 779, null, null, null]);
  });
});

describe('FOUND-Time hooks', () => {
  it('FOUND-Time-15 useDayKey changes once at local midnight', async () => {
    jest.useFakeTimers();
    useDeviceZone('Asia/Kolkata');
    jest.setSystemTime(Date.UTC(2026, 11, 10, 18, 29, 30)); // 23:59:30 IST
    let renders = 0;
    const { result } = await renderHook(() => { renders++; return useDayKey(); });
    expect(result.current).toBe('2026-12-10');
    const before = renders;
    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(result.current).toBe('2026-12-10'); // the timer waits for midnight plus 1 s
    await act(async () => { jest.advanceTimersByTime(1_000); });
    expect(result.current).toBe('2026-12-11');
    expect(renders - before).toBe(1);
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(renders - before).toBe(1);
  });
  it('FOUND-Time-33 useDayKey follows clock.set and re-reads when the app becomes active', async () => {
    jest.useFakeTimers();
    useDeviceZone('UTC');
    clock.set(Date.UTC(2026, 11, 10, 12));
    let listener: (s: string) => void = () => undefined;
    const sub = jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
      listener = fn;
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener);
    const { result } = await renderHook(() => useDayKey());
    expect(result.current).toBe('2026-12-10');
    clock.set(Date.UTC(2026, 11, 12, 8));
    await act(async () => listener('active'));
    expect(result.current).toBe('2026-12-12');
    sub.mockRestore();
  });
  it('FOUND-Time-34 useDayKey recomputes when the active zone changes', async () => {
    jest.useFakeTimers();
    clock.set(Date.UTC(2026, 11, 10, 20, 0)); // 20:00 on the 10th in UTC, 01:30 on the 11th in Kolkata
    useDeviceZone('UTC');
    const { result } = await renderHook(() => useDayKey());
    expect(result.current).toBe('2026-12-10');
    await act(async () => setTzSettings({ homeTz: 'Asia/Kolkata' }));
    expect(result.current).toBe('2026-12-11');
  });
  it('FOUND-Time-35 useNow ticks every minute by default and on request', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(1_000_000);
    const { result } = await renderHook(() => useNow());
    const start = result.current;
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(result.current - start).toBe(60_000);
    const fast = await renderHook(() => useNow(1000));
    const t0 = fast.result.current;
    await act(async () => { jest.advanceTimersByTime(3000); });
    expect(fast.result.current - t0).toBe(3000);
  });
  it('FOUND-Time-36 hooks stop updating after unmount', async () => {
    jest.useFakeTimers();
    let renders = 0;
    const a = await renderHook(() => { renders++; return useDayKey(); });
    const b = await renderHook(() => { renders++; return useNow(); });
    await a.unmount();
    await b.unmount();
    const settled = renders;
    await act(async () => { jest.advanceTimersByTime(3 * 86_400_000); });
    expect(renders).toBe(settled);
  });
});
