import { looksNow } from '@/features/flame/now';
import { nativeRing, pushRingStyle } from '@/lib/notify';
import { onTheme } from '@/theme';

import { ringStyle } from './ring-style';
import { useAlarms } from './store';

// The ring screen works with Betterish closed, so it keeps its own copy of the lines and the flame.
if (typeof jest === 'undefined' && nativeRing) {
  const push = () => pushRingStyle(JSON.stringify(ringStyle(useAlarms.getState().roast, looksNow())));
  if (useAlarms.persist.hasHydrated()) push();
  useAlarms.persist.onFinishHydration(push);
  useAlarms.subscribe((s, p) => { if (s.roast !== p.roast) push(); });
  onTheme(push);
}
