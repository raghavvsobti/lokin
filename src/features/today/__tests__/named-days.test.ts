import { registry } from '@/lib/registry';

import { useToday } from '../store';

it('FOUND-Demo-05 a holiday the app names itself is not user data, a mode set by hand is', async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useToday.getState().autoName(() => 'Holiday');
  expect(Object.keys(useToday.getState().modeDays).length).toBeGreaterThan(0);
  expect(registry.hasUserData()).toBe(false);
  useToday.getState().setMode('Sick');
  expect(registry.hasUserData()).toBe(true);
});
