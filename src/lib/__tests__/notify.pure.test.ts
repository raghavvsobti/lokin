import { applyQuiet, expand, summaryContent, toTriggers, type Occurrence, type PingRequest } from '../notify';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);

const LA = 'America/Los_Angeles';
const UTC = 'UTC';
const t = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
const base: PingRequest = { key: 'water:w:1', kind: 'water', ownerId: 'w', when: { type: 'daily', min: 480 }, title: 'Water', body: 'Drink', to: 'Water' };
const quiet = { on: true, from: 1320, to: 360 };
const ctx = (over: Partial<Parameters<typeof toTriggers>[1]> = {}) => ({ at: t(2027, 1, 15, 7), tz: UTC, deviceTz: UTC, quiet, briefOn: false, exact: true, ...over });
const hm = (ms: number, tz = UTC) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);

describe('notify pure planning', () => {
  it('FOUND-Notify-08 daily 480 outside quiet maps to one DAILY trigger', () => {
    const out = toTriggers([base], ctx());
    expect(out).toHaveLength(1);
    expect(out[0].trigger).toMatchObject({ type: 'daily', hour: 8, minute: 0 });
    expect(out[0].identifier).toBe('lokin:water:w:1');
  });

  it('FOUND-Notify-09 weekly Mon, Wed, Sun at 420 maps to three WEEKLY triggers with Expo weekdays', () => {
    const r: PingRequest = { ...base, key: 'habit:h:1', kind: 'habit', when: { type: 'weekly', days: [0, 2, 6], min: 420 } };
    const out = toTriggers([r], ctx());
    expect(out.map((o) => (o.trigger as { weekday: number }).weekday).sort()).toEqual([1, 2, 4]);
    expect(out.every((o) => (o.trigger as { type: string }).type === 'weekly')).toBe(true);
    expect(new Set(out.map((o) => o.identifier)).size).toBe(3);
  });

  it('FOUND-Notify-10 a skip day turns daily into DATE triggers for the 7 day horizon', () => {
    const r: PingRequest = { ...base, skip: ['2027-01-16'] };
    const out = toTriggers([r], ctx());
    expect(out).toHaveLength(6);
    expect(out.every((o) => (o.trigger as { type: string }).type === 'date')).toBe(true);
    const days = out.map((o) => new Date((o.trigger as { date: number }).date).toISOString().slice(0, 10));
    expect(days).not.toContain('2027-01-16');
    expect(hm((out[0].trigger as { date: number }).date)).toBe('08:00');
    expect(days[0]).toBe('2027-01-15');
  });

  it('FOUND-Notify-11 monthly day 31 clamps to month end', () => {
    const r: PingRequest = { ...base, when: { type: 'monthly', day: 31, min: 540 } };
    const occ = expand(r, t(2027, 1, 15), 400, { tz: UTC, max: 12 });
    expect(occ).toHaveLength(12);
    expect(occ.slice(0, 4).map((o) => new Date(o.at).toISOString().slice(0, 10))).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('FOUND-Notify-12 yearly 29 Feb with feb28 rings 28 Feb in common years', () => {
    const r: PingRequest = { ...base, kind: 'wish', when: { type: 'yearly', month: 2, day: 29, min: 0, feb29: 'feb28' } };
    const occ = expand(r, t(2027, 1, 1), 366 * 3, { tz: UTC, max: 2 });
    expect(occ.map((o) => o.at)).toEqual([t(2027, 2, 28), t(2028, 2, 29)]);
  });

  it('FOUND-Notify-13 interval 540 to 1200 every 90 minutes gives 16 occurrences in 48 hours', () => {
    const r: PingRequest = { ...base, when: { type: 'interval', fromMin: 540, toMin: 1200, gapMin: 90 } };
    const occ = expand(r, t(2027, 1, 15, 8), 2, { tz: UTC });
    expect(occ).toHaveLength(16);
    expect(hm(occ[0].at)).toBe('09:00');
    expect(hm(occ[1].at)).toBe('10:30');
    expect(hm(occ[7].at)).toBe('19:30');
    expect(new Set(occ.map((o) => o.key)).size).toBe(16);
  });

  const occOf = (req: PingRequest, at: number): Occurrence => ({ key: `${req.key}@x${at}`, at, req });

  it('FOUND-Notify-14 quiet folds respect items into one summary and lets bypass ring', () => {
    const med: PingRequest = { ...base, key: 'm:1', kind: 'medicine', title: 'Pill' };
    const wat: PingRequest = { ...base, key: 'w:1', kind: 'water', title: 'Water' };
    const at = t(2027, 1, 15, 23);
    const { ring, summaries } = applyQuiet([occOf(med, at), occOf(wat, at)], quiet, UTC);
    expect(ring.map((o) => o.req.kind)).toEqual(['medicine']);
    expect(summaries).toHaveLength(1);
    expect(summaries[0].at).toBe(t(2027, 1, 16, 6));
    expect(summaries[0].items.map((o) => o.req.kind)).toEqual(['water']);
  });

  it('FOUND-Notify-15 with quiet off everything rings and no summary exists', () => {
    const wat: PingRequest = { ...base, key: 'w:1' };
    const { ring, summaries } = applyQuiet([occOf(wat, t(2027, 1, 15, 23))], { ...quiet, on: false }, UTC);
    expect(ring).toHaveLength(1);
    expect(summaries).toEqual([]);
  });

  it('FOUND-Notify-16 a summary of 7 items reads 7 things and lists the first 5 titles', () => {
    const items = Array.from({ length: 7 }, (_, i) => occOf({ ...base, key: `k${i}`, title: `T${i}` }, t(2027, 1, 15, 23)));
    const c = summaryContent(items);
    expect(c.title).toBe('7 things while you were away.');
    expect(c.body).toBe('T0, T1, T2, T3, T4');
  });

  it('FOUND-Notify-20 exact off leaves a wish request without alarmClock delivery', () => {
    const wish: PingRequest = { ...base, key: 'wish:p:1', kind: 'wish', when: { type: 'once', at: t(2027, 1, 20) }, publicTitle: 'Reminder' };
    const out = toTriggers([wish], ctx({ exact: false }));
    expect((out[0].trigger as { delivery?: string }).delivery).toBeUndefined();
  });

  it('FOUND-Notify-21 exact on gives a wish request alarmClock delivery', () => {
    const wish: PingRequest = { ...base, key: 'wish:p:1', kind: 'wish', when: { type: 'once', at: t(2027, 1, 20) }, publicTitle: 'Reminder' };
    const out = toTriggers([wish], ctx({ exact: true }));
    expect((out[0].trigger as { delivery?: string }).delivery).toBe('alarmClock');
  });

  it('FOUND-Notify-25 with the home zone active a daily 480 fires at 08:00 Kolkata', () => {
    const out = toTriggers([base], ctx({ tz: 'Asia/Kolkata', deviceTz: LA, quiet: { ...quiet, on: false } }));
    const date = (out[0].trigger as { date: number }).date;
    expect(hm(date, 'Asia/Kolkata')).toBe('08:00');
  });

  it('FOUND-Notify-26 daily 150 on the spring forward day fires once at 03:30', () => {
    const r: PingRequest = { ...base, when: { type: 'daily', min: 150 }, skip: ['2027-03-15'] };
    const occ = expand(r, t(2027, 3, 14, 0, 0) - 8 * 3_600_000, 1, { tz: LA });
    const onDay = occ.filter((o) => o.key.includes('2027-03-14'));
    expect(onDay).toHaveLength(1);
    expect(hm(onDay[0].at, LA)).toBe('03:30');
  });

  it('FOUND-Notify-27 a private medicine request shows the public title and hides the name', () => {
    const med: PingRequest = { ...base, key: 'medicine:m:1', kind: 'medicine', title: 'Metformin 500', body: 'With food', publicTitle: 'Time for your reminder', when: { type: 'daily', min: 480 } };
    const out = toTriggers([med], ctx({ showOnLock: false }));
    const content = out[0].content as { title: string; body: string; data: { visibility: string } };
    expect(content.title).toBe('Time for your reminder');
    expect(JSON.stringify([content.title, content.body])).not.toMatch(/Metformin/);
    expect(content.data.visibility).toBe('private');
  });

  it('FOUND-Notify-27 a medicine or wish without a publicTitle still hides its text on the lock screen', () => {
    for (const kind of ['medicine', 'wish'] as const) {
      const r: PingRequest = { ...base, key: `${kind}:x:1`, kind, title: 'Metformin 500', body: 'With food', when: { type: 'daily', min: 480 } };
      const content = toTriggers([r], ctx({ showOnLock: false }))[0].content as { title: string; body: string };
      expect(JSON.stringify([content.title, content.body])).not.toMatch(/Metformin|food/);
      expect(content.title).not.toBe('');
    }
  });
});
