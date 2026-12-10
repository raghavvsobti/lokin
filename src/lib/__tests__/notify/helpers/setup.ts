import { Platform } from 'react-native';

import { configureNotify, resetNotifyEnv } from '../../../notify/env';
import { resetEngine } from '../../../notify/engine';
import { useLedger } from '../../../notify/ledger';
import { usePings } from '../../../notify/pings';
import { useInbox } from '../../../inbox';
import { resetOs } from './fakeOs';

/** 2027-01-15 08:00:00 UTC, a Friday. */
export const NOW = Date.UTC(2027, 0, 15, 8, 0, 0);
export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

/** Reset every notify store, the fake OS and the env to a fixed UTC clock on Android. */
export function freshNotify(opts: { platform?: string } = {}): void {
  resetOs();
  resetNotifyEnv();
  resetEngine();
  (Platform as { OS: string }).OS = opts.platform ?? 'android';
  usePings.setState(usePings.getInitialState(), true);
  useLedger.setState(useLedger.getInitialState(), true);
  useInbox.setState({ items: [] });
  configureNotify({ now: () => NOW, tz: () => 'UTC', deviceTz: () => 'UTC', quiet: () => ({ on: false, from: 1320, to: 360 }), demo: () => false, isLocked: () => false, isSignedIn: () => true, isRoute: () => true });
}
