import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import type { Ms } from '@/lib/time';
import type { ReadingData } from './store';

/** One daily ping for the book you are reading. It stops when the book is finished or removed. */
export function planReading(snap: Snap, _at: Ms): PingRequest[] {
  const r = snap.reading as ReadingData | undefined;
  const b = r ? live(r.books).find((x) => x.status === 'now' && x.nudge) : undefined;
  if (!b?.nudge) return [];
  return [{ key: `reading:${b.id}:nudge`, kind: 'reading', ownerId: b.id, when: { type: 'daily', min: b.nudge.min }, title: b.title, body: 'Read a few pages', to: 'Reading' }];
}

registerPlanner('reading', ['reading'], planReading);
