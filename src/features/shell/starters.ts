// Contract gap: habits has no addHabit/archive actions yet. Remove the disable when it has.
// eslint-disable-next-line no-restricted-imports
import { useHabits, type Habit } from '@/features/habits/store';
import { EVERY_DAY } from '@/features/today/dates';
import type { Min } from '@/lib/time';

/** One habit a starter or onboarding can create. */
export type StarterHabit = { key: string; name: string; short: string; icon: Habit['icon']; at: (wake: Min | null) => Min };

const wakeOr = (wake: Min | null) => wake ?? 390;
const clamp = (m: number) => Math.max(0, Math.min(1439, m));

/** Every habit onboarding or a starter can create. Names come from here, never from a screen. */
export const STARTER_HABITS: Record<string, StarterHabit> = {
  wake: { key: 'wake', name: 'Wake up', short: 'Wake', icon: 'Sun', at: wakeOr },
  pooja: { key: 'pooja', name: 'Pooja', short: 'Pooja', icon: 'Lotus', at: (w) => clamp(wakeOr(w) + 15) },
  gym: { key: 'gym', name: 'Gym', short: 'Gym', icon: 'Dumbbell', at: (w) => clamp(wakeOr(w) + 60) },
  read: { key: 'read', name: 'Read', short: 'Read', icon: 'Book', at: () => 1290 },
  water: { key: 'water', name: 'Water', short: 'Water', icon: 'Leaf', at: () => 540 },
  journal: { key: 'journal', name: 'Journal', short: 'Journal', icon: 'Heart', at: () => 1305 },
  winddown: { key: 'winddown', name: 'Wind down', short: 'Wind down', icon: 'Leaf', at: () => 1350 },
};

/** Starter chips on the onboarding habits step, in order. */
export const ONBOARD_HABITS = ['wake', 'pooja', 'gym', 'read', 'water'] as const;

export type Starter = { id: 'morning' | 'evening'; title: string; habits: string[] };

/** The two starters on First. The row sub is built from `habits`, so it never promises more than it makes. */
export const STARTERS: readonly Starter[] = [
  { id: 'morning', title: 'My morning', habits: ['wake', 'gym', 'read'] },
  { id: 'evening', title: 'My evening', habits: ['read', 'journal', 'winddown'] },
];

/** "Wake up, Gym, Read" */
export const starterSub = (s: Starter): string => s.habits.map((k) => STARTER_HABITS[k].name).join(', ');

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Names of the habits that are still there (soft deleted ones do not count). */
export function liveHabitNames(): string[] {
  return useHabits.getState().habits.filter((h) => h.deletedAt === null && h.archivedAt === null).map((h) => h.name);
}

/** Starter keys that would add a habit, skipping names that exist already (any case). */
export function missingKeys(keys: readonly string[], custom: readonly string[] = []): { name: string; key: string | null }[] {
  const have = liveHabitNames();
  const seen: string[] = [];
  const out: { name: string; key: string | null }[] = [];
  const all = [...keys.map((k) => ({ name: STARTER_HABITS[k]?.name ?? '', key: k })), ...custom.map((n) => ({ name: n.trim(), key: null }))];
  for (const x of all) {
    if (!x.name || have.some((h) => same(h, x.name)) || seen.some((h) => same(h, x.name))) continue;
    seen.push(x.name);
    out.push(x);
  }
  return out;
}

/** Create habits. Returns the ids made. Starts with zero streaks. */
export function createHabits(list: readonly { name: string; key: string | null }[], wake: Min | null): string[] {
  return list.map(({ name, key }) => {
    const st = key ? STARTER_HABITS[key] : null;
    // The Habits group owns the record shape (it is being converted to BaseRecord). Pass only the fields a person chooses.
    const add = useHabits.getState().add as unknown as (h: Record<string, unknown>) => string;
    return add({
      name,
      short: st?.short ?? Array.from(name).slice(0, 10).join(''),
      time: st ? st.at(wake) : clamp(wakeOr(wake) + 120),
      days: EVERY_DAY,
      pauseIn: [],
      counts: true,
      icon: st?.icon ?? 'Leaf',
    });
  });
}

/** Take back habits made a moment ago. */
export function removeHabits(ids: readonly string[]): void {
  const h = useHabits.getState();
  ids.forEach((id) => {
    h.archive(id);
    h.purge(id);
  });
}
