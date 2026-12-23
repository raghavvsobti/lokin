import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import { router } from 'expo-router';

import More from '@/app/more';
import { AREAS, sections, visible } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const navigate = router.navigate as jest.Mock;
const push = router.push as jest.Mock;

beforeEach(() => { registry.resetAll(); useTestClock('2026-12-14T10:00:00', 'Asia/Dubai'); navigate.mockClear(); push.mockClear(); useDiscover.setState({ pins: [] }); });

const tile = (name: string) => screen.getByLabelText(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, `));

describe('More tab', () => {
  it('FIND-More-01 every switched-on place is a tile under its area heading', async () => {
    await renderScreen(<More />);
    for (const a of AREAS) expect(screen.getAllByText(a.label).length).toBeGreaterThan(0);
    for (const f of visible([])) expect({ id: f.id, found: screen.queryAllByLabelText(`${f.name}, ${f.line}`).length > 0 }).toEqual({ id: f.id, found: true });
    expect(sections([]).length).toBe(6);
  });

  it('FIND-More-02 a switched-off place is not shown and the row reads 1 switched off', async () => {
    useDiscover.getState().setOn('Fast', false);
    await renderScreen(<More />);
    expect(screen.queryByLabelText(/^Fasting, /)).toBeNull();
    expect(screen.getAllByText('Your Betterish').length).toBeGreaterThan(1);
    expect(screen.getByText('1 switched off')).toBeTruthy();
  });

  it('FIND-More-03 tapping a tile opens its screen', async () => {
    await renderScreen(<More />);
    await fireEvent.press(tile('Water'));
    expect(push).toHaveBeenCalledWith({ pathname: '/Water', params: undefined });
  });

  it('FIND-More-04 long press pins a place under Pinned, long press again unpins it', async () => {
    await renderScreen(<><More /><ToastHost /></>);
    expect(screen.queryByText('Pinned')).toBeNull();
    await fireEvent(tile('Water'), 'longPress');
    expect(useDiscover.getState().pins).toEqual(['Water']);
    expect(screen.getByText('Pinned')).toBeTruthy();
    expect(screen.getByText('Pinned Water')).toBeTruthy();
    expect(screen.getByText('Hold a tile to pin it. Pins show on Today.')).toBeTruthy();
    await fireEvent(screen.getAllByLabelText(/^Water, /)[0]!, 'longPress');
    expect(useDiscover.getState().pins).toEqual([]);
    expect(screen.getByText('Unpinned Water')).toBeTruthy();
    expect(screen.queryByText('Pinned')).toBeNull();
  });

  it('FIND-More-05 the seventh pin is refused with a toast', async () => {
    useDiscover.setState({ pins: ['Todo', 'Calendar', 'Notes', 'Medicine', 'Journal', 'Mood'] });
    await renderScreen(<><More /><ToastHost /></>);
    await fireEvent(screen.getAllByLabelText(/^Water, /)[0]!, 'longPress');
    expect(useDiscover.getState().pins).toHaveLength(6);
    expect(useDiscover.getState().pins).not.toContain('Water');
    expect(screen.getByText('Six pins is the limit. Unpin one first.')).toBeTruthy();
  });

  it('FIND-More-06 the search row opens Search', async () => {
    await renderScreen(<More />);
    await fireEvent.press(screen.getByLabelText('Search Betterish'));
    expect(push).toHaveBeenCalledWith({ pathname: '/Search', params: undefined });
  });
});
