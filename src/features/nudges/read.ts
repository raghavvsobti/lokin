import { dayInfo } from '@/features/habits/streak';
import type { HabitsData, Modes } from '@/features/habits/types';
import type { Snap } from '@/lib/notify';
import { dayKey, type Ms } from '@/lib/time';

import type { Tone } from './store';

/**
 * The tone a planner writes in. A snapshot with no nudges data (an old caller, a test) reads as
 * Gentle, the plain wording these pings always had. A saved store always has a tone: Cheeky unless changed.
 */
export function toneOf(snap: Snap): Tone {
  const t = (snap.nudges as { tone?: Tone } | undefined)?.tone;
  return t === 'Gentle' || t === 'Cheeky' || t === 'Savage' ? t : snap.nudges ? 'Cheeky' : 'Gentle';
}

/** Today has habits planned and none is ticked. A snapshot with no habits reads as false, so Savage stays quiet. */
export function nothingTicked(snap: Snap, at: Ms): boolean {
  const data = snap.habits as HabitsData | undefined;
  if (!data) return false;
  const modes = (snap.today as { modeDays?: Modes } | undefined)?.modeDays ?? {};
  const info = dayInfo(data, dayKey(at), modes);
  return info.planned.length > 0 && info.done.length === 0;
}
