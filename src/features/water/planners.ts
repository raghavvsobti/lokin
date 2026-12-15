import { toneOf } from '@/features/nudges/read';
import { water } from '@/features/nudges/tone';
import { litres } from '@/lib/format';
import { registerPlanner } from '@/lib/notify';
import { dayKey, minOf } from '@/lib/time';

import { planWater, waterOn } from './logic';
import type { WaterData } from './store';

registerPlanner('water', ['water', 'nudges'], (snap, at) => {
  const d = snap.water as WaterData | undefined;
  if (!d) return [];
  const tone = toneOf(snap);
  const today = dayKey(at);
  return planWater(d, at).map((p) => {
    // Gentle keeps the plan's own wording. Cheeky and Savage reword it from the same litres.
    const text = tone === 'Gentle' ? { title: 'Water', body: p.body } : water(tone, { soFar: litres(p.day === today ? waterOn(d.entries, p.day) : 0) });
    return {
      key: `water:${p.day}:${minOf(p.at)}`, kind: 'water' as const, ownerId: p.day, when: { type: 'once' as const, at: p.at },
      title: text.title, body: text.body, to: 'Water',
    };
  });
});
