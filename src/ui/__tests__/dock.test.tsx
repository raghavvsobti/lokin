// The floating dock: a lime highlight slides from the last tab to the new
// one, each tap gives a light buzz, and tapping the tab you are on does not
// stack the same screen again.
import { router } from 'expo-router';

import { haptic } from '@/lib/haptics';
import { lastDockIndex, TabBar } from '@/ui/screen';
import { fireEvent, renderScreen, screen } from '../../../test/render';

beforeEach(() => jest.clearAllMocks());

describe('dock', () => {
  it('UI-Dock-01 remembers the tab it showed, so the next screen slides from there', async () => {
    await renderScreen(<TabBar active="health" />);
    expect(lastDockIndex()).toBe(2);
    await renderScreen(<TabBar active="stuff" />);
    expect(lastDockIndex()).toBe(4);
  });

  it('UI-Dock-02 a tap on another tab buzzes once and opens it', async () => {
    const tap = jest.spyOn(haptic, 'tap');
    await renderScreen(<TabBar active="today" />);
    await fireEvent.press(screen.getByRole('tab', { name: /^Glow/ }));
    expect(tap).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith('/glow');
  });

  it('UI-Dock-03 a tap on the tab you are on does not open it again', async () => {
    await renderScreen(<TabBar active="today" />);
    await fireEvent.press(screen.getByRole('tab', { name: /^Today/ }));
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('UI-Dock-04 the sliding highlight waits for the bar size, then shows, hidden from screen readers', async () => {
    await renderScreen(<TabBar active="people" />);
    expect(screen.queryByTestId('dock-pill', { includeHiddenElements: true })).toBeNull();
    await fireEvent(screen.getByTestId('tabbar'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 66 } } });
    const pill = screen.getByTestId('dock-pill', { includeHiddenElements: true });
    expect(pill.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('UI-Dock-05 every tab is at least 44 tall', async () => {
    await renderScreen(<TabBar active="today" />);
    for (const tab of screen.getAllByRole('tab')) {
      const h = (Array.isArray(tab.props.style) ? Object.assign({}, ...tab.props.style) : tab.props.style)?.height as number;
      expect(h).toBeGreaterThanOrEqual(44);
    }
  });
});
