import { registerPlanner } from '@/lib/notify';

import { activeOf, type GymData } from './store';
import { planRest } from './logic';

registerPlanner('gym', ['gym'], (snap, at) => {
  const d = snap.gym as GymData | undefined;
  const s = d ? activeOf(d.sessions) : undefined;
  const p = planRest(s, at);
  return s && p
    ? [{ key: `gym:rest:${s.id}`, kind: 'gym' as const, ownerId: s.id, when: { type: 'once' as const, at: p.at }, title: 'Rest over', body: p.body, to: 'GymDay', params: { day: String(s.dayIndex) }, quiet: 'bypass' as const }]
    : [];
});
