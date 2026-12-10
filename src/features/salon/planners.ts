import { registerPlanner } from '@/lib/notify';
import { dayKey } from '@/lib/time';

import { planSalon } from './logic';
import type { SalonData } from './store';

registerPlanner('salon', ['salon'], (snap, at) => {
  const d = snap.salon as SalonData | undefined;
  const p = d ? planSalon(d, at, dayKey(at)) : null;
  return p ? [{ key: 'salon:haircut:due', kind: 'salon' as const, ownerId: 'haircut', when: { type: 'once' as const, at: p.at }, title: 'Haircut day', body: p.body, to: 'Salon' }] : [];
});
