import { registerPlanner } from '@/lib/notify';
import { minOf } from '@/lib/time';

import { planWater } from './logic';
import type { WaterData } from './store';

registerPlanner('water', ['water'], (snap, at) => {
  const d = snap.water as WaterData | undefined;
  if (!d) return [];
  return planWater(d, at).map((p) => ({
    key: `water:${p.day}:${minOf(p.at)}`, kind: 'water' as const, ownerId: p.day, when: { type: 'once' as const, at: p.at },
    title: 'Water', body: p.body, to: 'Water',
  }));
});
