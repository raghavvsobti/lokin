import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { addDays, dayKey, type Day } from '@/lib/time';
import { modeDays } from '@/features/today/actions';
import { useHabits } from './store';
import { habitRun, isDone, mainStreak, scheduledThen, shouldCelebrate } from './streak';
import type { Celebration, TickSource } from './types';

/** @deprecated Use `haptic.tap` from `@/lib/haptics`. */
export const tap = (): void => haptic.tap();

export type TickResult = { on: boolean; celebrations: Celebration[] };

/**
 * Tick or untick a habit for a day (today by default).
 * A tick that lands on a milestone (7, 14, 30, 50, 100, 365) for the habit or the main flame queues
 * a celebration once per run. For today the full screen flame opens at once (main first, then the
 * habit on dismiss). A late tick only queues it: it shows the next time the app opens.
 * An untick takes back a celebration nobody saw yet.
 */
export function tickHabit(id: string, day: Day = dayKey(), celebrate = true, source: TickSource = 'tap'): TickResult | null {
  const store = useHabits.getState();
  const habit = store.habits.find((h) => h.id === id);
  if (!habit) return null;
  const modes = modeDays();
  const was = isDone(store, id, day);
  const before = mainStreak(store, modes).n;
  store.tick(id, day, !was, was ? 'tap' : day === dayKey() ? source : 'backfill');
  haptic.tap();

  const s = useHabits.getState();
  if (was) {
    s.dropUnshown(id, habitRun(s, habit, modes).n);
    s.dropUnshown('main', mainStreak(s, modes).n);
    return { on: false, celebrations: [] };
  }
  const queued: Celebration[] = [];
  const main = mainStreak(s, modes);
  if (main.n > before && shouldCelebrate(s, 'main', main.since, main.n)) queued.push(useHabits.getState().queueCelebration('main', main.since, main.n));
  const run = habitRun(useHabits.getState(), habit, modes);
  if (shouldCelebrate(useHabits.getState(), id, run.since, run.n)) queued.push(useHabits.getState().queueCelebration(id, run.since, run.n));
  if (celebrate && day === dayKey() && queued.length) {
    haptic.success();
    go('Celebrate', { cid: queued[0].id });
  }
  return { on: true, celebrations: queued };
}

/** Celebrations nobody has seen yet: main first, then habits by streak, longest first. */
export function pendingCelebrations(): Celebration[] {
  return useHabits
    .getState()
    .celebrations.filter((c) => c.deletedAt === null && c.shownAt === null)
    .sort((a, b) => Number(b.scope === 'main') - Number(a.scope === 'main') || b.n - a.n);
}

/** Open the oldest queued celebration, if any. Called once at app open. */
export function showQueuedCelebration(): boolean {
  const next = pendingCelebrations()[0];
  if (!next) return false;
  go('Celebrate', { cid: next.id });
  return true;
}

export const FIX_UNTIL_MIN = 12 * 60;

/** Yesterday can be ticked from the Habit screen until noon, when the habit was planned then. */
export function canFixYesterday(id: string, minutesNow: number): boolean {
  const s = useHabits.getState();
  const h = s.habits.find((x) => x.id === id);
  if (!h || minutesNow >= FIX_UNTIL_MIN) return false;
  const y = addDays(dayKey(), -1);
  return y >= h.activeFrom && scheduledThen(s, h, y, modeDays());
}
