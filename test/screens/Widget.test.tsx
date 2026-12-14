import '@/features/water/selectors';

jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import { StyleSheet } from 'react-native';

import Widget from '@/app/Widget';
import { waterStep } from '@/features/water/actions';
import { possessive } from '@/lib/format';
import { registry } from '@/lib/registry';
import { renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useTestClock('2026-12-10T10:00');
});

// The screen is now the Widgets screen (quick action previews). Its own tests are WIDGET-10 to 12 in
// Quick.test.tsx. The checks below are the ones from the old habit preview that still apply.
describe('Widget', () => {
  it('START-Widget-09 every cell of a preview is a button at least 44 high', async () => {
    await renderScreen(<Widget />);
    const cells = screen.getAllByRole('button');
    expect(cells.length).toBeGreaterThanOrEqual(13);
    for (const cell of cells) {
      const flat = StyleSheet.flatten(cell.props.style) as { minHeight?: number; height?: number };
      expect(Math.max(flat.minHeight ?? 0, flat.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
  });

  it('START-Widget-05 glass mode steps one 250 ml glass', () => {
    expect(waterStep({ mode: 'Glass', glass: 250, bottle: 1000 })).toEqual({ ml: 250, label: '1 glass' });
  });

  it('START-Widget-04 a quarter of a 750 ml bottle is 188 ml', () => {
    expect(waterStep({ mode: 'Bottle', bottle: 750, glass: 250 })).toEqual({ ml: 188, label: '¼ bottle' });
  });

  it('START-Widget-07 possessive of a name ending in s', () => {
    expect(possessive('Charles')).toBe("Charles'");
  });
});
