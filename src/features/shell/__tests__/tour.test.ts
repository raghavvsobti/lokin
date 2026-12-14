import { isRoute } from '@/lib/routes';
import { THEMES } from '@/theme';

import { TOUR } from '../tour';

describe('tour content', () => {
  it('START-Tour-01 seven pages: welcome, the five tabs in dock order, settings', () => {
    expect(TOUR.map((s) => s.id)).toEqual(['hello', 'today', 'squad', 'glow', 'brain', 'stash', 'yours']);
  });

  it('START-Tour-02 every page has a short title, a body, features that each open a real screen, and no em dashes', () => {
    for (const s of TOUR) {
      expect(s.title.length).toBeLessThanOrEqual(40);
      expect(s.body.length).toBeLessThanOrEqual(160);
      expect(s.features.length).toBeGreaterThanOrEqual(2);
      expect(s.hero in THEMES.bodega.hero).toBe(true);
      for (const f of s.features) {
        expect({ page: s.id, f: f.name, route: isRoute(f.to) }).toEqual({ page: s.id, f: f.name, route: true });
        expect(`${f.name}${f.line}`).not.toMatch(/—/);
      }
      expect(`${s.title}${s.body}`).not.toMatch(/—/);
    }
  });

  it('START-Tour-04 no page claims there is no cloud, since sign-in exists', () => {
    expect(JSON.stringify(TOUR)).not.toMatch(/no cloud/i);
  });

  it('START-Tour-03 the tour covers every tab root and the main tools', () => {
    const all = new Set(TOUR.flatMap((s) => s.features.map((f) => f.to)));
    for (const to of ['Main', 'People', 'Water', 'Medicine', 'Journal', 'Goals', 'ScreenTime', 'Gadgets', 'Vault', 'Map', 'Pings', 'Settings', 'Notes', 'Calendar']) expect({ to, in: all.has(to) }).toEqual({ to, in: true });
  });
});
