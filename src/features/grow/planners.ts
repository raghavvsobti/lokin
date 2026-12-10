import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { dayKey, type Ms, type Weekday } from '@/lib/time';
import type { PracticeLog, Skill } from './logic';

/**
 * One `goal` ping (the kind of the Goals "Nudge me" switch the user set it with) per skill with a nudge, at its time on its days. A day already practised skips
 * today's ring. The copy only says what is true when it rings.
 */
export function planGrow(d: { skills: readonly Skill[]; logs: readonly PracticeLog[] }, at: Ms): PingRequest[] {
  const today = dayKey(at);
  return d.skills
    .filter((s) => s.deletedAt === null && s.nudge)
    .flatMap((s): PingRequest[] => {
      const n = s.nudge as NonNullable<Skill['nudge']>;
      const days = n.days.flatMap((on, i) => (on ? [i as Weekday] : []));
      if (days.length === 0) return [];
      const practised = d.logs.some((l) => l.deletedAt === null && l.skillId === s.id && l.day === today && l.minutes > 0);
      return [{
        key: `grow:${s.id}:nudge`,
        kind: 'goal',
        ownerId: s.id,
        when: days.length === 7 ? { type: 'daily', min: n.min } : { type: 'weekly', days, min: n.min },
        ...(practised ? { skip: [today] } : {}),
        title: s.name,
        body: 'Time to practise',
        to: 'Grow',
      }];
    });
}

registerPlanner('grow', ['grow'], (snap: Snap, at) => planGrow(snap.grow as never, at));
