import { render, screen } from '@testing-library/react-native';

import { PillTray } from '../PillTray';
import { sleepStars } from '../motion';
import { SleepSky } from '../SleepSky';

describe('SleepSky', () => {
  it('keeps the spoken label and shows the empty line', async () => {
    await render(<SleepSky nights={[0, 0, 0, 0, 0, 0, 0]} label="No sleep data yet" />);
    expect(screen.getByLabelText('No sleep data yet')).toBeTruthy();
  });
  it('lights one star per night with sleep and sizes them by goal', () => {
    const s = sleepStars([480, 0, 240, 0, 0, 0, 600], 480);
    expect(s).toHaveLength(7);
    expect(s.map((x) => x.lit)).toEqual([true, false, true, false, false, false, true]);
    expect(s[0].scale).toBe(1);
    expect(s[2].scale).toBeCloseTo(0.5);
    expect(s[6].scale).toBe(1);
  });
});

describe('PillTray', () => {
  it('names each pill and its state', async () => {
    await render(<PillTray pills={[{ id: 'a', name: 'Cetirizine', taken: true }, { id: 'b', name: 'Vitamin D', taken: false }]} />);
    expect(screen.getByLabelText('Cetirizine, taken today')).toBeTruthy();
    expect(screen.getByLabelText('Vitamin D, not taken yet')).toBeTruthy();
  });
  it('renders nothing for an empty tray', async () => {
    await render(<PillTray pills={[]} />);
    expect(screen.toJSON()).toBeNull();
  });
});
