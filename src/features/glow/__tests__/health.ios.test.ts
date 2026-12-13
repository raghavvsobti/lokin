import * as HC from 'react-native-health-connect';

import * as health from '../health';

describe('Health on iPhone', () => {
  it('PLATFORM-Health-01 jest resolves the iOS file: no Health Connect, nothing to read, no module touched', async () => {
    expect(health.canHealth).toBe(false);
    expect(await health.connectHealth()).toBe('missing');
    expect(await health.healthAllowed()).toBe(false);
    expect(await health.readHealth(['2026-12-13'])).toEqual([]);
    expect(() => health.openHealthApp()).not.toThrow();
    expect(HC.getSdkStatus).not.toHaveBeenCalled();
    expect(HC.initialize).not.toHaveBeenCalled();
  });
});
