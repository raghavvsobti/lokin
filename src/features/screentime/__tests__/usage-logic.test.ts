import { compareLine, limitStatus, summarize, toRows } from '../logic';

const apps = [
  { pkg: 'com.google.android.youtube', label: 'YouTube', category: 'Video', ms: 62 * 60000, opens: 9, self: false },
  { pkg: 'com.whatsapp', label: 'WhatsApp', category: 'Social', ms: 41 * 60000, opens: 30, self: false },
  { pkg: 'com.netflix.mediaclient', label: 'Netflix', category: 'Video', ms: 20 * 60000, opens: 1, self: false },
  { pkg: 'app.lokin', label: 'lokin', category: 'Other', ms: 12 * 60000, opens: 4, self: true },
];

describe('screen time logic', () => {
  it('LEARN-ScreenTime-30 summary: total minutes, apps sorted, categories summed, share of the top app', () => {
    const s = summarize(apps);
    expect(s.totalMin).toBe(135);
    expect(s.apps.map((a) => a.label)).toEqual(['YouTube', 'WhatsApp', 'Netflix', 'lokin']);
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
