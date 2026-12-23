import { dateFormat } from '@/lib/format';
import { localePrefs } from '@/lib/settings';
import { deviceTz } from '@/lib/time';

/** Counts how many formatters get built while `run` works. */
function built(run: () => void): number {
  const Real = Intl.DateTimeFormat;
  const RealNumber = Intl.NumberFormat;
  let n = 0;
  const Counted = function (this: unknown, ...a: ConstructorParameters<typeof Intl.DateTimeFormat>) { n += 1; return new Real(...a); } as unknown as typeof Intl.DateTimeFormat;
  const CountedNumber = function (this: unknown, ...a: ConstructorParameters<typeof Intl.NumberFormat>) { n += 1; return new RealNumber(...a); } as unknown as typeof Intl.NumberFormat;
  Intl.DateTimeFormat = Counted;
  Intl.NumberFormat = CountedNumber;
  try { run(); } finally { Intl.DateTimeFormat = Real; Intl.NumberFormat = RealNumber; }
  return n;
}

describe('PERF-Intl-01 formatters are built once, not once per date on screen', () => {
  it('asks Intl for the phone zone once across many calls', () => {
    let zone = '';
    expect(built(() => { for (let i = 0; i < 200; i += 1) zone = deviceTz(); })).toBe(1);
    expect(zone).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('reuses one date formatter for the same locale and options', () => {
    expect(built(() => { for (let i = 0; i < 50; i += 1) dateFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(0); })).toBe(1);
    expect(dateFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(0)).toBe('January');
  });

  it('reads the locale facts from Intl once however often prefs are asked for', () => {
    expect(built(() => { for (let i = 0; i < 100; i += 1) localePrefs(); })).toBeLessThanOrEqual(2);
  });
});
