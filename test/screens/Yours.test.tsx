import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import Settings from '@/app/Settings';
import Yours from '@/app/Yours';
import { FEATURES } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { registry } from '@/lib/registry';
import { fireEvent, renderScreen, screen } from '../render';

beforeEach(() => { registry.resetAll(); });

describe('Your Betterish', () => {
  it('FIND-Yours-01 every non-core place has a switch and core places have none', async () => {
    await renderScreen(<Yours />);
    expect(screen.getByText('Your Betterish')).toBeTruthy();
    expect(screen.getByText('Switch off what you do not use.')).toBeTruthy();
    for (const f of FEATURES.filter((x) => !x.core)) expect(screen.getByRole('switch', { name: new RegExp(`^${f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) })).toBeTruthy();
    // One switch per hideable place, plus the Daily tip and Quiet mode. Core places add none.
    expect(screen.getAllByRole('switch')).toHaveLength(FEATURES.filter((x) => !x.core).length + 2);
    expect(screen.queryByText('Switch everything on')).toBeNull();
  });

  it('FIND-Yours-02 switching Fasting off writes off and Settings reads 1 switched off', async () => {
    await renderScreen(<Settings />);
    expect(screen.getByText('Everything is on')).toBeTruthy();
    await screen.unmount();
    await renderScreen(<Yours />);
    await fireEvent.press(screen.getByText('Fasting'));
    expect(useDiscover.getState().off).toEqual(['Fast']);
    await screen.unmount();
    await renderScreen(<Settings />);
    expect(screen.getByText('Your Betterish')).toBeTruthy();
    expect(screen.getByText('1 switched off')).toBeTruthy();
  });

  it('FIND-Yours-03 Switch everything on clears off and then goes away', async () => {
    useDiscover.getState().setOff(['Fast', 'Sips']);
    await renderScreen(<Yours />);
    await fireEvent.press(screen.getByText('Switch everything on'));
    expect(useDiscover.getState().off).toEqual([]);
    expect(screen.queryByText('Switch everything on')).toBeNull();
  });

  it('FIND-Yours-04 the Daily tip switch writes tips', async () => {
    await renderScreen(<Yours />);
    expect(useDiscover.getState().tips).toBe(true);
    await fireEvent.press(screen.getByText('Daily tip'));
    expect(useDiscover.getState().tips).toBe(false);
    await fireEvent.press(screen.getByText('Daily tip'));
    expect(useDiscover.getState().tips).toBe(true);
  });
});
