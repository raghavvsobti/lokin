import { useEffect } from 'react';

import { live } from '@/lib/record';
import { useStat } from '@/lib/stats';
import { dayKey, type Ms } from '@/lib/time';
import { goalDone, habitDoneCount } from './progress';
import { useGoals } from './store';

/**
 * Keeps goals that count a habit honest: the last count is stored, a goal whose habit was deleted turns
 * into a hand counted goal, and linked goals that reach their target are marked done.
 */
export function useSyncGoals(reading: unknown, nowMs: Ms): void {
  const goals = useGoals((s) => s.goals);
  const logs = useGoals((s) => s.logs);
  const habits = useStat('goals.habitSnap') ?? undefined;
  const today = dayKey(nowMs);
  useEffect(() => {
    const { updateGoal, detachHabit, setCompleted } = useGoals.getState();
    for (const g of live(goals)) {
      if (g.progress.mode === 'habit') {
        const n = habitDoneCount(habits as never, g.progress.habitId, g.progress.since, today);
        if (n === null) { detachHabit(g.id, g.base); continue; }
        if (n !== g.base) updateGoal(g.id, { base: n });
      }
      const { done } = goalDone(g, logs, habits as never, reading as never, today);
      if (done >= g.target && g.completedAt === null) setCompleted(g.id, nowMs);
      else if (done < g.target && g.completedAt !== null) setCompleted(g.id, null);
    }
  }, [goals, logs, habits, reading, today, nowMs]);
}
