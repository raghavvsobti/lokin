import { router } from 'expo-router';

import { renderScreen, fireEvent, screen } from '../../../test/render';
import { TabBar } from '../screen';

const tab = (name: string) => screen.getAllByRole('tab').find((t) => String(t.props.accessibilityLabel ?? '').startsWith(`${name}, tab`))!;

describe('tab bar', () => {
  beforeEach(() => jest.clearAllMocks());

  it('NAV-Tab-01 the tab you are in takes you back to its root page (Person -> Squad root)', async () => {
    await renderScreen(<TabBar active="people" />);
    await fireEvent.press(tab('Squad'));
    expect((router as unknown as { dismissTo: jest.Mock }).dismissTo).toHaveBeenCalledWith('/squad');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('NAV-Tab-02 another tab still opens its own root', async () => {
    await renderScreen(<TabBar active="people" />);
    await fireEvent.press(tab('Glow'));
    expect(router.navigate).toHaveBeenCalledWith('/glow');
  });
});
