import { registerPlanner } from '@/lib/notify';
import { dayKey } from '@/lib/time';

import { planSip } from './logic';
import type { SipsData } from './store';

registerPlanner('sips', ['sips'], (snap, at) => {
  const d = snap.sips as SipsData | undefined;
  const p = d ? planSip(d, at) : null;
  return p ? [{ key: `sip:${dayKey(at)}:last`, kind: 'sip' as const, ownerId: dayKey(at), when: { type: 'once' as const, at: p.at }, title: 'Last cup soon', body: p.body, to: 'Sips' }] : [];
});
