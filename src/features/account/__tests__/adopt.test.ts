import { useAccount } from '@/features/account/store';
import { usePings } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { adoptAccountPrefs } from '../adopt';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState(empty());
});

describe('adoptAccountPrefs (D24)', () => {
  it('moves a v1 user travel time off and brief time into settings and pings, once', () => {
    useAccount.setState({ travelTime: false, briefTime: '6:30 am' });
    expect(adoptAccountPrefs()).toBe(true);
    expect(useSettings.getState().travelTime).toBe(false);
    expect(usePings.getState().briefMin).toBe(390);
    // Moved: the account now holds defaults, so a second run changes nothing the user sets later.
    useSettings.setState({ travelTime: true });
    expect(adoptAccountPrefs()).toBe(false);
    expect(useSettings.getState().travelTime).toBe(true);
  });

  it('leaves settings alone when the account holds the defaults', () => {
    usePings.getState().set({ briefMin: 480 });
    expect(adoptAccountPrefs()).toBe(false);
    expect(usePings.getState().briefMin).toBe(480);
    expect(useSettings.getState().travelTime).toBe(true);
  });
});
