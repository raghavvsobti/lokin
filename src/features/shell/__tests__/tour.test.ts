import { isRoute } from '@/lib/routes';
import { THEMES } from '@/theme';

import { TOUR } from '../tour';

describe('tour content', () => {
  it('START-Tour-01 six steps: the five tabs in dock order, then Make it yours', () => {
    expect(TOUR.map((s) => s.id)).toEqual(['today', 'squad', 'glow', 'brain', 'stash', 'yours']);
  });
  it('START-Tour-02 every step has a short title, a body, three things to try and a real screen to open', () => {
    for (const s of TOUR) {
      expect(s.title.length).toBeLessThanOrEqual(40);
      expect(s.body.length).toBeLessThanOrEqual(120);
      expect(s.tries).toHaveLength(3);
      expect({ id: s.id, route: isRoute(s.to) }).toEqual({ id: s.id, route: true });
      expect(s.hero in THEMES.bodega.hero).toBe(true);
      expect(`${s.title}${s.body}${s.tries.join('')}`).not.toMatch(/—/);
    }
  });
});
