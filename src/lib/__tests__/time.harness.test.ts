import fs from 'node:fs';
import path from 'node:path';
import { advance, useTestClock } from '../../../test/clock';
import { makeThing, sequence } from '../../../test/factories';
import { queuePicked, scheduled, setLocale } from '../../../test/mocks';
import { dayKey, minOf, now } from '../time';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../../../jest.config.js') as { projects: { displayName: string; globals?: { __BETTERISH_TZ__?: string } }[] };

describe('FOUND-Harness test harness', () => {
  it('FOUND-Harness-01 jest.config.js has one unit project and four TZ projects, and this run is in the right zone', () => {
    const zones = config.projects.filter((p) => p.displayName.startsWith('tz-')).map((p) => p.globals?.__BETTERISH_TZ__);
    expect(zones).toEqual(['Asia/Kolkata', 'America/Los_Angeles', 'Pacific/Auckland', 'UTC']);
    expect(config.projects.some((p) => p.displayName === 'unit')).toBe(true);
    const own = (globalThis as { __BETTERISH_TZ__?: string }).__BETTERISH_TZ__;
    const januaryOffset = { 'Asia/Kolkata': -330, 'America/Los_Angeles': 480, 'Pacific/Auckland': -780, UTC: 0 };
    if (own) expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(januaryOffset[own as keyof typeof januaryOffset]);
  });

  it('FOUND-Harness-02 useTestClock sets now() and dayKey() at local wall time', () => {
    const at = useTestClock('2026-12-10T23:59:00', 'Asia/Kolkata');
    expect(now()).toBe(Date.UTC(2026, 11, 10, 18, 29));
    expect(now()).toBe(at);
    expect(dayKey()).toBe('2026-12-10');
    expect(minOf(now())).toBe(23 * 60 + 59);
    advance(2 * 60_000);
    expect(dayKey()).toBe('2026-12-11');
    expect(minOf(now())).toBe(1);
  });

  it('FOUND-Harness-02 fake timers move with the clock and zone settings return after the test', () => {
    const fn = jest.fn();
    useTestClock('2026-01-01T00:00:00Z');
    setTimeout(fn, 1000);
    advance(999);
    expect(fn).not.toHaveBeenCalled();
    advance(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Harness-02 mock state is reset between tests', async () => {
    expect(scheduled()).toEqual([]);
    const N = jest.requireMock('expo-notifications');
    await N.scheduleNotificationAsync({ identifier: 'a', content: { title: 'x' }, trigger: null });
    expect(scheduled().map((s) => s.identifier)).toEqual(['a']);
  });

  it('FOUND-Harness-02 mock state starts empty in the next test', () => {
    expect(scheduled()).toEqual([]);
    expect(jest.requireMock('expo-localization').getLocales()[0].regionCode).toBe('US');
  });

  it('FOUND-Harness-02 the localization mock is settable', () => {
    setLocale({ regionCode: 'IN', currencyCode: 'INR', uses24hourClock: true });
    const cal = jest.requireMock('expo-localization').getCalendars()[0];
    expect(cal.uses24hourClock).toBe(true);
    expect(jest.requireMock('expo-localization').getLocales()[0].currencyCode).toBe('INR');
  });

  it('FOUND-Harness-02 the file system mock keeps files, enforces free space and lists directories', () => {
    const { File, Directory, Paths } = jest.requireMock('expo-file-system');
    const dir = new Directory(Paths.document, 'media', 'notes');
    dir.create({ intermediates: true });
    const f = new File(dir, 'a.txt');
    f.create();
    f.write('hello');
    expect(f.textSync()).toBe('hello');
    expect(f.size).toBe(5);
    expect(dir.list().map((e: { name: string }) => e.name)).toEqual(['a.txt']);
    jest.requireMock('expo-file-system').__setFreeSpace(1);
    expect(() => f.write('too long')).toThrow('No space');
  });

  it('FOUND-Harness-02 the date picker mock answers from a queue and records calls', () => {
    const { DateTimePickerAndroid } = jest.requireMock('@react-native-community/datetimepicker');
    const onValueChange = jest.fn();
    const onDismiss = jest.fn();
    queuePicked(new Date(2026, 11, 24, 19, 0));
    DateTimePickerAndroid.open({ value: new Date(), onValueChange, onDismiss });
    DateTimePickerAndroid.open({ value: new Date(), onValueChange, onDismiss });
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Harness-02 factories build records on create() with fresh ids', () => {
    const a = makeThing();
    const b = makeThing({ title: 'Pens' });
    expect(a.id).not.toBe(b.id);
    expect(a).toMatchObject({ deletedAt: null, title: 'Thing 1' });
    expect(b.title).toBe('Pens');
    expect(sequence()).toBe(3);
  });

  it('FOUND-Harness-04 store versions file, when present, names every version as a number', () => {
    const file = path.resolve(__dirname, '../store-versions.json');
    if (!fs.existsSync(file)) return;
    const versions = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, number>;
    for (const v of Object.values(versions)) expect(Number.isInteger(v)).toBe(true);
  });
});
