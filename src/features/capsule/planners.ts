import { registerPlanner } from '@/lib/notify';
import { atMin, dayKey } from '@/lib/time';

import type { CapsuleData } from './store';

// One ping at 9 am on the day a capsule opens.
registerPlanner('capsule', ['capsule'], (snap, at) => {
  const d = snap.capsule as CapsuleData | undefined;
  if (!d) return [];
  const today = dayKey(at);
  return d.capsules.filter((c) => c.deletedAt === null && c.openedAt === null && c.openOn >= today && atMin(c.openOn, 540) > at).map((c) => ({
    key: `capsule:${c.id}`, kind: 'capsule' as const, ownerId: c.id, when: { type: 'once' as const, at: atMin(c.openOn, 540) },
    title: 'A letter from past you', body: `You wrote it on ${c.writtenOn}. It opens today.`, to: 'Capsule',
  }));
});
