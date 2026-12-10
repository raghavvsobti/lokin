import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { dayKey, type Ms, type Weekday } from '@/lib/time';
import { goalDone } from './progress';
import type { GoalsData } from './store';

/** One ping per goal with a nudge, on the days and time chosen. Done goals stay quiet. */
export function planGoals(snap: Snap, at: Ms): PingRequest[] {
  const g = snap.goals as GoalsData | undefined;
  if (!g) return [];
  const today = dayKey(at);
  return live(g.goals)
    .filter((x) => x.nudge && x.completedAt === null && goalDone(x, g.logs, snap.habits as never, snap.reading as never, today).done < x.target)
    .map((x) => {
      const days = (x.nudge?.days ?? []).flatMap((on, i) => (on ? [i as Weekday] : []));
      return {
        key: `goal:${x.id}:nudge`, kind: 'goal' as const, ownerId: x.id,
        when: days.length === 7 ? { type: 'daily' as const, min: x.nudge?.min ?? 0 } : { type: 'weekly' as const, days, min: x.nudge?.min ?? 0 },
        title: x.name, body: x.nextStep ? `Next: ${x.nextStep}` : 'Time to move on this', to: 'Goals',
      };
    })
    .filter((r) => r.when.type === 'daily' || (r.when.type === 'weekly' && r.when.days.length > 0));
}

registerPlanner('goals', ['goals', 'habits', 'reading'], planGoals);
