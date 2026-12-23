import { pauseAlarmsOfHabit } from '@/features/alarms/actions';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { addDays, dayKey, now, type Day } from '@/lib/time';
import { modeDays } from '@/features/today/actions';
import { suggestPlan } from './sense';
import { useHabits } from './store';
import { habitRun, isDone, isSkipped, mainStreak, replay, optionalThen, scheduledThen, shouldCelebrate } from './streak';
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
  return y >= h.activeFrom && (scheduledThen(s, h, y, modeDays()) || optionalThen(s, h, y, modeDays()));
}

/** Cross-feature: make a habit (onboarding, First starters). Zero streak, no alarm. Returns its id. */
export function addHabit(h: { name: string; short?: string; time: number; days?: boolean[]; pauseIn?: import('./types').Mode[]; about?: string; counts?: boolean; icon?: import('./types').HabitIcon }): string {
  const name = h.name.trim();
  return useHabits.getState().add({
    name, short: h.short ?? name.split(/\s+/)[0] ?? name, time: Math.max(0, Math.min(1439, Math.round(h.time))),
    days: h.days && h.days.length === 7 ? h.days : [true, true, true, true, true, true, true], pauseIn: h.pauseIn ?? suggestPlan(name).off, ...(suggestPlan(name).easy.length ? { easyIn: suggestPlan(name).easy } : null), ...(h.about ? { about: h.about } : null), counts: h.counts ?? true, icon: h.icon ?? 'Leaf',
  });
}

/** Cross-feature: move a habit to Archived (history kept). Its alarms switch off. */
export function archiveHabit(id: string): void {
  useHabits.getState().archive(id);
  void pauseAlarmsOfHabit(id);
}

/** Cross-feature undo for a habit made a moment ago: archive, then delete for good. */
export function discardHabit(id: string): void {
  useHabits.getState().archive(id);
  useHabits.getState().purge(id);
}

/** Skip a habit for today: not missed, the streak holds. Does nothing once it is ticked. */
export function skipHabit(id: string): void {
  useHabits.getState().skip(id, dayKey());
  haptic.tap();
}

/** Take today's skip back. */
export function unskipHabit(id: string): void {
  useHabits.getState().unskip(id, dayKey());
  haptic.tap();
}

export const skippedToday = (id: string): boolean => isSkipped(useHabits.getState(), id, dayKey());

/** Freezes bought in the Spark shop and still in hand. Closes the finished days first. */
export function boughtFreezesInHand(): number {
  useHabits.getState().settle();
  const s = useHabits.getState();
  return replay(s.snapshots, s.boughtFreezes).bought;
}

/** Add one bought freeze. It protects the days from today on and does not expire. `shard` marks one made from freeze shards. */
export function addBoughtFreeze(kind?: 'shard'): void {
  useHabits.getState().addBoughtFreeze(now(), kind ? { kind } : undefined);
}

/**
 * A streak that broke at the end of yesterday and can still be bought back: yesterday was missed, the
 * day before it held, and nothing has saved it. The break is under 24 hours old all through today.
 */
export function repairableDay(): Day | null {
  const h = useHabits.getState();
  h.settle();
  const s = useHabits.getState();
  const r = replay(s.snapshots, s.boughtFreezes);
  const today = dayKey();
  const y = addDays(today, -1);
  if (r.status.get(y) !== 'missed') return null;
  const before = r.status.get(addDays(y, -1));
  return before === 'lit' || before === 'frozen' ? y : null;
}

/** Buy the broken streak back: a freeze that is spent on yesterday at once. */
export function addRepair(): void {
  useHabits.getState().addBoughtFreeze(now(), { kind: 'repair' });
}

/** Plan a day off. The streak treats it as a rest day and no freeze is used. */
export function addRestPass(day: Day): void {
  useHabits.getState().addBoughtFreeze(now(), { kind: 'rest', for: day });
}

/** The days a rest pass was bought for. */
export function restPassDays(): Day[] {
  return (useHabits.getState().boughtFreezes ?? []).filter((b) => b.deletedAt === null && b.kind === 'rest' && b.for !== undefined).map((b) => b.for as Day).sort();
}
