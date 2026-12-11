import type { RefObject } from 'react';

import { haptic } from '@/lib/haptics';

import type { NudgeRef } from './nudge';

/**
 * Save was tapped with something missing. Buzz once and shake each block that needs the
 * person. The caller shows the red line that says what is missing.
 */
export function refuse(...boxes: (RefObject<NudgeRef | null> | false | null | undefined)[]): void {
  haptic.warning();
  for (const b of boxes) if (b) b.current?.shake();
}
