import { flickInk } from '@/theme/flick';
import { PAID_THEMES } from '@/theme/paid';
import { THEMES, themeOf } from '@/theme/themes';

const app = require('../../../app.json') as { expo: { name: string; scheme: string[]; slug: string; android: { package: string }; ios: { bundleIdentifier: string } } };

describe('Flick', () => {
  it.each([...Object.keys(THEMES), ...Object.keys(PAID_THEMES)])('UI-Flick-01 wears %s: accent body, a belly you can tell from it, ink outline', (name) => {
    const t = themeOf(name);
    for (const dark of [false, true]) {
      const i = flickInk(t, dark);
      expect(i.body).toBe(dark ? t.dark.pop : t.light.pop);
      expect(i.line).toBe(t.light.ink);
      expect(i.belly).not.toBe(i.body);
      for (const hex of Object.values(i)) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('the rename', () => {
  it('keeps what a phone already holds: the package id, the EAS project and the old link scheme', () => {
    expect(app.expo.name).toBe('Betterish');
    expect(app.expo.scheme).toEqual(['betterish', 'lokin']);
    expect(app.expo.android.package).toBe('app.lokin');
    expect(app.expo.ios.bundleIdentifier).toBe('app.lokin');
    expect(app.expo.slug).toBe('lokin');
  });
});
