import { registerPlanner } from '@/lib/notify';

import { LINES, planBoosts } from './logic';
import type { BoostData } from './store';

registerPlanner('boost', ['boost'], (snap, at) => {
  const d = snap.boost as BoostData | undefined;
  if (!d) return [];
  return planBoosts(d, at).map((b) => ({
    key: `boost:${b.day}:${b.slot}`, kind: 'boost' as const, ownerId: b.day, when: { type: 'once' as const, at: b.at },
    title: 'Daily boost', body: LINES[b.line]!, to: 'Boost', params: { line: String(b.line) },
  }));
});
