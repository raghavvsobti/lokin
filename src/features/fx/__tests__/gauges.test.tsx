import { render } from '@testing-library/react-native';

import { barHeight, clamp01, cupPath, levelY, pagePath } from '../gauge-shape';
import { Drain, Vessel, WeekBars } from '../Gauges';

describe('fill gauges', () => {
  it('FX-Gauge-01 clamp01 keeps 0..1 and survives NaN', () => {
    expect([clamp01(-1), clamp01(0.4), clamp01(3), clamp01(NaN)]).toEqual([0, 0.4, 1, 0]);
  });
  it('FX-Gauge-02 the liquid top sits at the bottom when empty and the top when full', () => {
    expect([levelY(0, 80), levelY(1, 80), levelY(0.25, 80)]).toEqual([80, 0, 60]);
  });
  it('FX-Gauge-03 cup and page paths start with a move and close', () => {
    expect(cupPath(60, 60)).toMatch(/^M 0 0.* Z$/);
    expect(pagePath(40, 60)).toMatch(/^M 0 0.* Z$/);
  });
  it('FX-Gauge-04 done days stand tallest, rest days are a sliver', () => {
    expect(barHeight('done', 50)).toBe(50);
    expect(barHeight('planned', 50)).toBeLessThan(50);
    expect(barHeight('rest', 50)).toBeLessThan(barHeight('missed', 50));
  });
  it('FX-Gauge-05 the plain fallbacks render with their label', async () => {
    const v = await render(<><Vessel kind="cup" pct={0.5} color="#c60" label="Caffeine, half of your limit" /><Drain pct={0.2} color="#c60" label="Oat milk, 20% left" /></>);
    expect(v.getByLabelText('Caffeine, half of your limit')).toBeTruthy();
    expect(v.getByLabelText('Oat milk, 20% left')).toBeTruthy();
    const w = await render(<WeekBars color="#c60" days={[{ label: 'M', state: 'done' }, { label: 'T', state: 'rest', today: true }]} />);
    expect(w.getByText('T', { includeHiddenElements: true })).toBeTruthy();
  });
});
