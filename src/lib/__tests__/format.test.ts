import * as fc from 'fast-check';
import type * as Localization from 'expo-localization';
import { setLocale } from '../../../test/mocks';
import { clock } from '../time';
import { useSettings } from '../settings';
import {
  ago, convertDistance, count, duration, formatDay, formatDistance, formatMoney, formatTime, formatTimeRange,
  fractionDigits, initialOf, joinNames, litres, localePrefs, money, parseMoney, percent, plural, possessive,
  relDay, sumMoney, type Money,
} from '../format';

type Prefs = Record<string, unknown>;
const settings = useSettings as unknown as { setState(p: Prefs): void };
const DEFAULTS: Prefs = { timeFormat: 'system', weekStart: 'system', region: null, currency: null, distanceUnit: 'system', travelTime: false, homeTz: 'Asia/Kolkata' };
type Extra = { uses24?: boolean; firstWeekday?: number };
/** Device locale for the next calls. The mock derives decimal separator from Intl and the unit system from the region. */
const locale = (tag: string, region: string, currency: string, _decimal: string, _group: string, extra: Extra = {}) =>
  setLocale({ languageTag: tag, regionCode: region, currencyCode: currency, uses24hourClock: extra.uses24 ?? false, firstWeekday: extra.firstWeekday ?? 2 });
const set12 = () => settings.setState({ timeFormat: '12h' });
const set24 = () => settings.setState({ timeFormat: '24h' });
const T0 = Date.UTC(2026, 11, 10, 6, 30); // 12:00 on 2026-12-10 in Kolkata

beforeEach(() => {
  locale('en-IN', 'IN', 'INR', '.', ',');
  settings.setState(DEFAULTS);
  clock.set(T0);
});
afterEach(() => { clock.set(null); jest.restoreAllMocks(); });

describe('FOUND-Format locale', () => {
  it('FOUND-Format-17 localePrefs resolves the device locale', () => {
    locale('de-DE', 'DE', 'EUR', ',', '.', { uses24: true, firstWeekday: 2 });
    expect(localePrefs()).toEqual({ locale: 'de-DE', region: 'DE', currency: 'EUR', hour12: false, weekStart: 0, distanceUnit: 'km', decimal: ',' });
    locale('en-US', 'US', 'USD', '.', ',', { uses24: false, firstWeekday: 1 });
    expect(localePrefs()).toEqual({ locale: 'en-US', region: 'US', currency: 'USD', hour12: true, weekStart: 6, distanceUnit: 'mi', decimal: '.' });
  });
  it('FOUND-Format-18 settings overrides win over the device', () => {
    locale('en-US', 'US', 'USD', '.', ',', { uses24: false, firstWeekday: 1 });
    settings.setState({ timeFormat: '24h', weekStart: 'mon', region: 'GB', currency: 'GBP', distanceUnit: 'km' });
    expect(localePrefs()).toMatchObject({ locale: 'en-GB', region: 'GB', currency: 'GBP', hour12: false, weekStart: 0, distanceUnit: 'km' });
  });
  it('FOUND-Format-19 missing device data falls back to en-US defaults', () => {
    const bare = { languageTag: 'en', languageCode: 'en', regionCode: null, currencyCode: null, decimalSeparator: null, measurementSystem: null };
    jest.spyOn(jest.requireMock<typeof Localization>('expo-localization'), 'getLocales').mockReturnValue([bare as unknown as Localization.Locale]);
    jest.spyOn(jest.requireMock<typeof Localization>('expo-localization'), 'getCalendars').mockReturnValue([{ uses24hourClock: null, firstWeekday: null, timeZone: null } as unknown as Localization.Calendar]);
    expect(localePrefs()).toEqual({ locale: 'en', region: 'US', currency: 'USD', hour12: true, weekStart: 0, distanceUnit: 'km', decimal: '.' });
  });
});

describe('FOUND-Format numbers', () => {
  it('FOUND-Format-01 plural', () => {
    expect([plural(0, 'day'), plural(1, 'day'), plural(2, 'day'), plural(1000, 'day'), plural(1, 'person', 'people')])
      .toEqual(['0 days', '1 day', '2 days', '1,000 days', '1 person']);
    expect(plural(2, 'person', 'people')).toBe('2 people');
    expect(plural(-1, 'day')).toBe('-1 day');
  });
  it('FOUND-Format-02 count groups by locale', () => {
    expect(count(1234567)).toBe('12,34,567');
    locale('de-DE', 'DE', 'EUR', ',', '.');
    expect(count(1234567)).toBe('1.234.567');
  });
  it('FOUND-Format-20 count falls back to comma groups when Intl.NumberFormat is missing', () => {
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(() => { throw new Error('no Intl'); });
    expect([count(0), count(999), count(1000), count(1234567), count(-4321.5)]).toEqual(['0', '999', '1,000', '1,234,567', '-4,321.5']);
  });
  it('FOUND-Format-21 percent rounds and survives bad input', () => {
    expect([percent(0.914), percent(0), percent(1), percent(0.005), percent(Number.NaN), percent(1.5)]).toEqual(['91%', '0%', '100%', '1%', '0%', '150%']);
  });
  it('FOUND-Format-09 litres rounds to 0.05', () => {
    expect([litres(1200), litres(0), litres(2250), litres(1234)]).toEqual(['1.2 L', '0 L', '2.25 L', '1.25 L']);
    expect([litres(50), litres(30), litres(24), litres(3000), litres(-10)]).toEqual(['0.05 L', '0.05 L', '0 L', '3 L', '0 L']);
    locale('de-DE', 'DE', 'EUR', ',', '.');
    expect(litres(1250)).toBe('1,25 L');
  });
  it('FOUND-Format-08 duration', () => {
    expect([duration(425), duration(45), duration(0)]).toEqual(['7h 5m', '45m', '0m']);
    expect([duration(120), duration(59.6), duration(-5), duration(Number.NaN), duration(1500)]).toEqual(['2h', '1h', '0m', '0m', '25h']);
  });
  it('FOUND-Format-13 convertDistance', () => {
    const mi = convertDistance(6000, 'km', 'mi');
    expect(Math.abs(mi - 3728.23)).toBeLessThan(0.01);
    expect(Math.abs(convertDistance(mi, 'mi', 'km') - 6000)).toBeLessThan(0.01);
    expect(convertDistance(5, 'km', 'km')).toBe(5);
    expect(convertDistance(1, 'mi', 'km')).toBeCloseTo(1.609344, 6);
  });
  it('FOUND-Format-22 formatDistance', () => {
    locale('en-US', 'US', 'USD', '.', ',');
    expect(formatDistance(6000, 'km')).toBe('6,000 km');
    expect(formatDistance(5000, 'mi')).toBe('5,000 mi');
    expect(formatDistance(12.34, 'km')).toBe('12.3 km');
  });
  it('FOUND-Format-23 formatDistance falls back when Intl has no unit style', () => {
    locale('en-US', 'US', 'USD', '.', ',');
    const real = Intl.NumberFormat;
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(((l?: string, o?: Intl.NumberFormatOptions) => {
      if (o?.style === 'unit') throw new RangeError('unit style');
      return new real(l, o);
    }) as unknown as typeof Intl.NumberFormat);
    expect(formatDistance(6000, 'km')).toBe('6,000 km');
    expect(formatDistance(5000, 'mi')).toBe('5,000 mi');
  });
});

describe('FOUND-Format time of day', () => {
  it('FOUND-Format-03 12 hour text', () => {
    set12();
    expect([0, 390, 720, 1320, 1439, 60].map((m) => formatTime(m))).toEqual(['12:00 am', '6:30 am', '12:00 pm', '10:00 pm', '11:59 pm', '1:00 am']);
  });
  it('FOUND-Format-04 24 hour text', () => {
    set24();
    expect([formatTime(0), formatTime(390), formatTime(1439)]).toEqual(['00:00', '06:30', '23:59']);
  });
  it('FOUND-Format-24 system and explicit formats', () => {
    expect(formatTime(1320)).toBe('10:00 pm');
    setLocale({ uses24hourClock: true });
    expect(formatTime(1320)).toBe('22:00');
    expect(formatTime(1320, '12h')).toBe('10:00 pm');
    set12();
    expect(formatTime(1320, '24h')).toBe('22:00');
    expect(formatTime(1320 + 1440)).toBe('10:00 pm');
  });
  it('FOUND-Format-05 ranges drop :00', () => {
    set12();
    expect(formatTimeRange(1320, 360)).toBe('10 pm to 6 am');
    expect(formatTimeRange(1350, 390)).toBe('10:30 pm to 6:30 am');
    expect(formatTimeRange(1320, 390)).toBe('10 pm to 6:30 am');
    set24();
    expect(formatTimeRange(1320, 360)).toBe('22:00 to 06:00');
  });
});

describe('FOUND-Format days', () => {
  it('FOUND-Format-06 relDay', () => {
    const today = '2026-12-10';
    expect([-1, 0, 1, 3, -3, 40].map((n) => relDay(addN(today, n), today)))
      .toEqual(['Yesterday', 'Today', 'Tomorrow', 'in 3 days', '3 days ago', '19 Jan']);
  });
  it('FOUND-Format-25 formatDay styles in en-IN', () => {
    expect(formatDay('2026-12-08', 'short')).toBe('8 Dec');
    expect(formatDay('2026-12-08', 'long')).toMatch(/^Tuesday,? 8 December$/);
    expect(formatDay('2026-12-08', 'weekday')).toBe('Tue');
    expect(formatDay('2026-12-08', 'monthYear')).toBe('December 2026');
    expect(formatDay('2028-02-29', 'short')).toBe('29 Feb');
  });
  it('FOUND-Format-26 formatDay follows the locale order', () => {
    locale('en-US', 'US', 'USD', '.', ',');
    expect(formatDay('2026-12-08', 'short')).toBe('Dec 8');
  });
  it('FOUND-Format-27 formatDay falls back to English tables when Intl.DateTimeFormat fails', () => {
    jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => { throw new Error('no Intl'); });
    expect(formatDay('2026-12-08', 'short')).toBe('8 Dec');
    expect(formatDay('2026-12-08', 'long')).toBe('Tuesday, 8 December');
    expect(formatDay('2026-12-08', 'weekday')).toBe('Tue');
    expect(formatDay('2026-12-08', 'monthYear')).toBe('December 2026');
  });
  it('FOUND-Format-07 ago', () => {
    clock.set(0);
    const n = 0;
    const m = 60_000, h = 3_600_000, d = 86_400_000;
    expect([-30_000, -5 * m, -2 * h, -3 * d].map((t) => ago(n + t, n))).toEqual(['just now', '5 min ago', '2 hours ago', '3 days ago']);
    expect(ago(-40 * d, n)).toBe('22 Nov');
  });
  it('FOUND-Format-28 ago edges', () => {
    const n = T0;
    const m = 60_000, h = 3_600_000;
    expect([ago(n, n), ago(n - 44_000, n), ago(n - 45_000, n), ago(n - 90_000, n)]).toEqual(['just now', 'just now', '1 min ago', '1 min ago']);
    expect([ago(n - 59 * m, n), ago(n - 60 * m, n), ago(n - 23 * h, n), ago(n - 24 * h, n), ago(n - 29 * 24 * h, n)])
      .toEqual(['59 min ago', '1 hour ago', '23 hours ago', '1 day ago', '29 days ago']);
    expect(ago(n + 10_000, n)).toBe('just now');
    expect(ago(n + 5 * 24 * h, n)).toBe('15 Dec');
  });
});

describe('FOUND-Format money', () => {
  const asIs = (ml: Money) => formatMoney(ml);
  it('FOUND-Format-10 formatMoney', () => {
    expect(asIs({ minor: 245000, currency: 'INR' })).toBe('₹2,450');
    locale('en-US', 'US', 'USD', '.', ',');
    expect(asIs({ minor: 2450, currency: 'USD' })).toBe('$24.50');
    locale('ja-JP', 'JP', 'JPY', '.', ',');
    expect(asIs({ minor: 1500, currency: 'JPY' }).replace('￥', '¥')).toBe('¥1,500');
    locale('en-US', 'US', 'USD', '.', ',');
    expect(asIs({ minor: 1234, currency: 'KWD' })).toBe('KWD 1.234');
  });
  it('FOUND-Format-29 whole amounts drop zeros unless asked, floats never leak', () => {
    locale('en-US', 'US', 'USD', '.', ',');
    expect(formatMoney({ minor: 2500, currency: 'USD' })).toBe('$25');
    expect(formatMoney({ minor: 2500, currency: 'USD' }, { keepZeros: true })).toBe('$25.00');
    expect(formatMoney(money(2.3, 'USD'))).toBe('$2.30');
    expect(formatMoney({ minor: -1050, currency: 'USD' })).toBe('-$10.50');
    expect(formatMoney({ minor: 0, currency: 'USD' })).toBe('$0');
  });
  it('FOUND-Format-30 formatMoney uses plain spaces and survives Intl.NumberFormat being missing', () => {
    locale('de-DE', 'DE', 'EUR', ',', '.');
    expect(formatMoney({ minor: 123450, currency: 'EUR' })).toBe('1.234,50 €');
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(() => { throw new Error('no Intl'); });
    locale('en-US', 'US', 'USD', '.', ',');
    expect(formatMoney({ minor: 245050, currency: 'USD' })).toBe('$2,450.50');
    expect(formatMoney({ minor: 245000, currency: 'INR' })).toBe('₹2,450');
    expect(formatMoney({ minor: 1234, currency: 'KWD' })).toBe('KWD 1.234');
    expect(formatMoney({ minor: 1500, currency: 'JPY' })).toBe('¥1,500');
  });
  it('FOUND-Format-31 fractionDigits', () => {
    expect([fractionDigits('JPY'), fractionDigits('INR'), fractionDigits('KWD'), fractionDigits('USD')]).toEqual([0, 2, 3, 2]);
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(() => { throw new Error('no Intl'); });
    expect([fractionDigits('JPY'), fractionDigits('INR'), fractionDigits('KWD'), fractionDigits('xyz')]).toEqual([0, 2, 3, 2]);
  });
  it('FOUND-Format-32 money converts major units without float error', () => {
    expect(money(24.5, 'USD')).toEqual({ minor: 2450, currency: 'USD' });
    expect(money(1.005, 'USD')).toEqual({ minor: 101, currency: 'USD' });
    expect(money(2.3, 'USD').minor).toBe(230);
    expect(money(1500, 'JPY')).toEqual({ minor: 1500, currency: 'JPY' });
    expect(money(-2.3, 'USD').minor).toBe(-230);
    expect(money(1.234, 'KWD').minor).toBe(1234);
    expect(money(0.1 + 0.2, 'USD').minor).toBe(30);
  });
  it('FOUND-Format-11 parseMoney reads the locale decimal', () => {
    locale('de-DE', 'DE', 'EUR', ',', '.');
    expect(parseMoney('1.234,5', 'EUR')).toEqual({ minor: 123450, currency: 'EUR' });
    expect(parseMoney('2,345', 'EUR')).toBeNull();
    expect(parseMoney('abc', 'EUR')).toBeNull();
  });
  it('FOUND-Format-33 parseMoney edge cases', () => {
    locale('en-US', 'US', 'USD', '.', ',');
    expect(parseMoney('$24.50', 'USD')).toEqual({ minor: 2450, currency: 'USD' });
    expect(parseMoney(' 1,234 ', 'USD')).toEqual({ minor: 123400, currency: 'USD' });
    expect(parseMoney('USD 5', 'USD')).toEqual({ minor: 500, currency: 'USD' });
    expect(parseMoney('-3.5', 'USD')).toEqual({ minor: -350, currency: 'USD' });
    expect(parseMoney('.5', 'USD')).toEqual({ minor: 50, currency: 'USD' });
    expect(parseMoney('1,5,0', 'USD')).toBeNull();
    expect(parseMoney('1.2.3', 'USD')).toBeNull();
    expect(parseMoney('1abc2', 'USD')).toBeNull();
    expect(parseMoney('', 'USD')).toBeNull();
    expect(parseMoney('1.234', 'USD')).toBeNull();
    expect(parseMoney('1500.7', 'JPY')).toBeNull();
    expect(parseMoney('1500', 'JPY')).toEqual({ minor: 1500, currency: 'JPY' });
    expect(parseMoney('1.234', 'KWD')).toEqual({ minor: 1234, currency: 'KWD' });
    locale('en-IN', 'IN', 'INR', '.', ',');
    expect(parseMoney('₹12,34,567.5', 'INR')).toEqual({ minor: 123456750, currency: 'INR' });
  });
  it('FOUND-Format-12 sumMoney groups by currency', () => {
    expect(sumMoney([{ minor: 10000, currency: 'INR' }, { minor: 500, currency: 'USD' }, { minor: 5000, currency: 'INR' }]))
      .toEqual([{ minor: 15000, currency: 'INR' }, { minor: 500, currency: 'USD' }]);
    expect(sumMoney([{ minor: 1, currency: 'USD' }, { minor: 2, currency: 'EUR' }]).map((m) => m.currency)).toEqual(['EUR', 'USD']);
    expect(sumMoney([])).toEqual([]);
  });
  it('FOUND-Format-16 parseMoney inverts formatMoney', () => {
    const cases: [string, string, string, string, string][] = [
      ['en-IN', 'IN', 'INR', '.', ','], ['en-US', 'US', 'USD', '.', ','], ['de-DE', 'DE', 'EUR', ',', '.'],
      ['ja-JP', 'JP', 'JPY', '.', ','], ['en-US', 'US', 'KWD', '.', ','],
    ];
    fc.assert(fc.property(fc.integer({ min: 0, max: 1_000_000_000 }), fc.constantFrom(...cases), (minor, c) => {
      locale(...c);
      const m = { minor, currency: c[2] };
      return JSON.stringify(parseMoney(formatMoney(m), m.currency)) === JSON.stringify(m)
        && JSON.stringify(parseMoney(formatMoney(m, { keepZeros: true }), m.currency)) === JSON.stringify(m);
    }), { numRuns: 300 });
  });
});

describe('FOUND-Format names', () => {
  it('FOUND-Format-14 possessive and initialOf', () => {
    expect([possessive('Asha'), possessive('Charles')]).toEqual(["Asha's", "Charles'"]);
    expect([initialOf('Asha'), initialOf(''), initialOf('🙂 Sam'), initialOf(' sam')]).toEqual(['A', null, '🙂', 'S']);
    expect([possessive(' Asha '), possessive(''), possessive('JESS')]).toEqual(["Asha's", '', "JESS'"]);
  });
  it('FOUND-Format-34 initialOf keeps whole graphemes without Intl.Segmenter', () => {
    const family = '👨‍👩‍👧 Dad';
    const flag = '🇮🇳 India';
    const accent = 'école';
    const tone = '👍🏽 ok';
    const seg = (Intl as unknown as { Segmenter?: unknown }).Segmenter;
    const run = () => [initialOf(family), initialOf(flag), initialOf(accent), initialOf(tone), initialOf('   ')];
    const withSeg = run();
    (Intl as unknown as { Segmenter?: unknown }).Segmenter = undefined;
    try {
      expect(run()).toEqual(['👨‍👩‍👧', '🇮🇳', 'É', '👍🏽', null]);
    } finally {
      (Intl as unknown as { Segmenter?: unknown }).Segmenter = seg;
    }
    expect(withSeg).toEqual(['👨‍👩‍👧', '🇮🇳', 'É', '👍🏽', null]);
  });
  it('FOUND-Format-15 joinNames', () => {
    expect([joinNames(['Maya']), joinNames(['Maya', 'Sam']), joinNames(['Maya', 'Sam', 'Ali'])]).toEqual(['Maya', 'Maya and Sam', 'Maya and 2 more']);
    expect(joinNames([])).toBe('');
    expect(joinNames(['Maya', 'Sam', 'Ali'], 3)).toBe('Maya, Sam and Ali');
    expect(joinNames(['A', 'B', 'C', 'D'], 3)).toBe('A, B and 2 more');
    expect(joinNames(['A', 'B', 'C'], 1)).toBe('A and 2 more');
  });
});

function addN(day: string, n: number): string {
  const d = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)) + n));
  return d.toISOString().slice(0, 10);
}
