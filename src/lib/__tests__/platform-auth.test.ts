/* PLATFORM-Auth-* rows that need only the settings store and the router rules (docs/specs/PLATFORM.md S3). */

type Mod = { as: typeof import('@react-native-async-storage/async-storage').default };

describe('PLATFORM auth', () => {
  it('PLATFORM-Auth-03 a saved signedIn flag alone does not sign anyone in and the app starts on Login', async () => {
    jest.resetModules();
    const { as } = { as: (require('@react-native-async-storage/async-storage') as { default: Mod['as'] }).default };
    await as.clear();
    await as.setItem('lokin.settings', JSON.stringify({ state: { signedIn: true, email: 'a@b.c', name: 'Sam' }, version: 2 }));
    const { useSettings, isSignedIn } = require('../settings') as typeof import('../settings');
    const { decideRoute } = require('../routes') as typeof import('../routes');
    const { registry } = require('../registry') as typeof import('../registry');
    await registry.whenHydrated(['settings'], 1000);
    expect(useSettings.getState().mode).toBe('none');
    expect(isSignedIn(useSettings.getState())).toBe(false);
    expect(decideRoute(useSettings.getState(), 'index')).toBe('/Login');
  });
});
