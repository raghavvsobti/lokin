import { useScreenTime } from '../store';
import { compareLine, dueAlerts, limitStatus, summarize, toRows } from '../logic';

const apps = [
  { pkg: 'com.google.android.youtube', label: 'YouTube', category: 'Video', ms: 62 * 60000, opens: 9, self: false },
  { pkg: 'com.whatsapp', label: 'WhatsApp', category: 'Social', ms: 41 * 60000, opens: 30, self: false },
  { pkg: 'com.netflix.mediaclient', label: 'Netflix', category: 'Video', ms: 20 * 60000, opens: 1, self: false },
  { pkg: 'app.lokin', label: 'Betterish', category: 'Other', ms: 12 * 60000, opens: 4, self: true },
];

describe('screen time logic', () => {
  it('LEARN-ScreenTime-30 summary: total minutes, apps sorted, categories summed, share of the top app', () => {
    const s = summarize(apps);
    expect(s.totalMin).toBe(135);
    expect(s.apps.map((a) => a.label)).toEqual(['YouTube', 'WhatsApp', 'Netflix', 'Betterish']);
    expect(s.categories).toEqual([{ name: 'Video', min: 82 }, { name: 'Social', min: 41 }, { name: 'Other', min: 12 }]);
    expect(s.apps[0].share).toBeCloseTo(62 / 135, 3);
    expect(summarize([]).totalMin).toBe(0);
  });
  it('LEARN-ScreenTime-31 the line against yesterday: less is a win, more is said plainly, close is even', () => {
    expect(compareLine(135, 160)).toBe('25m less than yesterday. Big W.');
    expect(compareLine(160, 135)).toBe('25m more than yesterday.');
    expect(compareLine(140, 137)).toBe('About the same as yesterday.');
    expect(compareLine(140, null)).toBe('First day tracked. Tomorrow you get a comparison.');
  });
  it('LEARN-ScreenTime-32 a limit on a category or an app reads left or over', () => {
    const s = summarize(apps);
    expect(limitStatus({ pkg: 'Video', minutes: 60 }, s)).toEqual({ used: 82, text: '22m over', over: true });
    expect(limitStatus({ pkg: 'Games', minutes: 30 }, s)).toEqual({ used: 0, text: '30m left', over: false });
    expect(limitStatus({ pkg: 'com.whatsapp', minutes: 60 }, s)).toEqual({ used: 41, text: '19m left', over: false });
  });
  it('LEARN-ScreenTime-33 stored rows are one per app per day, in whole ms', () => {
    const rows = toRows('2026-12-11', apps.slice(0, 1));
    expect(rows).toEqual([{ day: '2026-12-11', pkg: 'com.google.android.youtube', label: 'YouTube', category: 'Video', ms: 3720000, source: 'usage-access' }]);
  });
});

describe('screen time limit pings', () => {
  const lim = (id: string, pkg: string, minutes: number, lastAlertDay: string | null = null, deletedAt: number | null = null) =>
    ({ id, pkg, minutes, lastAlertDay, deletedAt, createdAt: 0, updatedAt: 0 }) as never;
  const s = summarize(apps);

  it('LEARN-ScreenTime-40 only a limit that is over and not yet told today is due', () => {
    const due = dueAlerts([lim('a', 'Video', 60), lim('b', 'Games', 30), lim('c', 'com.whatsapp', 60)], s, '2026-12-12');
    expect(due.map((d) => [d.limit.id, d.used])).toEqual([['a', 82]]);
  });
  it('LEARN-ScreenTime-41 a limit already told today stays quiet, and is due again tomorrow', () => {
    const l = [lim('a', 'Video', 60, '2026-12-12')];
    expect(dueAlerts(l, s, '2026-12-12')).toEqual([]);
    expect(dueAlerts(l, s, '2026-12-13')).toHaveLength(1);
  });
  it('LEARN-ScreenTime-42 exactly at the limit is not over, and removed limits are ignored', () => {
    expect(dueAlerts([lim('a', 'Video', 82)], s, '2026-12-12')).toEqual([]);
    expect(dueAlerts([lim('a', 'Video', 60, null, 5)], s, '2026-12-12')).toEqual([]);
  });
  it('LEARN-ScreenTime-43 marking limits told stores the day on those limits only', () => {
    useScreenTime.setState({ limits: [lim('a', 'Video', 60), lim('b', 'Games', 30)] });
    useScreenTime.getState().markAlerted(['a'], '2026-12-12');
    const l = useScreenTime.getState().limits;
    expect(l.find((x) => x.id === 'a')?.lastAlertDay).toBe('2026-12-12');
    expect(l.find((x) => x.id === 'b')?.lastAlertDay).toBeNull();
  });
});
