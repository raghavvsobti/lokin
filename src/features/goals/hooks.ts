import { useEffect } from 'react';

import { live } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useStat } from '@/lib/stats';
import { now, useDayKey } from '@/lib/time';
import { goalDone, habitDoneCount } from './progress';
import { useGoals } from './store';

/**
 * Keeps goals that count a habit honest: the last count is stored, a goal whose habit was deleted turns
 * into a hand counted goal, and linked goals that reach their target are marked done.
 * Mount it on one screen only (Goals): two copies with different clocks would fight.
 * Nothing is detached until both stores have loaded, so a slow start never cuts a habit link.
 */
export function useSyncGoals(reading: unknown): void {
  const goals = useGoals((s) => s.goals);
  const logs = useGoals((s) => s.logs);
  const habits = useStat('goals.habitSnap') ?? undefined;
  const today = useDayKey();
  useEffect(() => {
    const loaded = registry.get('habits')?.hydrated() !== false && registry.get('goals')?.hydrated() !== false;
    if (!loaded || !habits) return;
    const { updateGoal, detachHabit, setCompleted } = useGoals.getState();
    for (const g of live(goals)) {
      if (g.progress.mode === 'habit') {
        const n = habitDoneCount(habits as never, g.progress.habitId, g.progress.since, today);
        if (n === null) { detachHabit(g.id, g.base); continue; }
        if (n !== g.base) updateGoal(g.id, { base: n });
      }
      const { done } = goalDone(g, logs, habits as never, reading as never, today);
      if (done >= g.target && g.completedAt === null) setCompleted(g.id, now());
      else if (done < g.target && g.completedAt !== null) setCompleted(g.id, null);
    }
  }, [goals, logs, habits, reading, today]);
}
