import { plural } from '@/lib/format';
import { newId, seedId } from '@/lib/id';
import { persisted } from '@/lib/store';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';

/** One line of a stop's checklist. */
export type Step = { id: string; text: string };

/**
 * The extras a stop on The grind can carry: a checklist and a note. Both are optional.
 * `checks` holds which steps were ticked on which day, so past days can be read back.
 */
export type StopsData = {
  steps: Record<string, Step[]>;
  notes: Record<string, string>;
  /** Day -> habit id -> ticked step ids. */
  checks: Record<string, Record<string, string[]>>;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    stops: StopsData;
  }
}

/** Days of step ticks kept. Older ones are dropped on the next tick. */
export const KEEP_DAYS = 90;

export const empty = (): StopsData => ({ steps: {}, notes: {}, checks: {} });

/** Sample: the gym stop has a checklist and a note, half done today. */
export const seed = (at: Ms): StopsData => {
  const gym = seedId('habits', 'gym');
  return {
    steps: { [gym]: [{ id: 's1', text: 'Warm up' }, { id: 's2', text: 'Lift' }, { id: 's3', text: 'Stretch' }] },
    notes: { [gym]: 'Carry a towel and the lock.' },
    checks: { [dayKey(at)]: { [gym]: ['s1', 's2', 's3'] } },
  };
};

/** How many of a stop's steps are ticked on a day. Ticks for steps that were removed do not count. */
export function stepCount(d: StopsData, habitId: string, day: Day): { done: number; total: number } {
  const steps = d.steps[habitId] ?? [];
  const ticked = new Set(d.checks[day]?.[habitId] ?? []);
  return { done: steps.filter((s) => ticked.has(s.id)).length, total: steps.length };
}

/** The short line under a stop: steps and a note. A done stop drops the count, so it never reads "0 of 12 steps" beside its tick. */
export function stopExtra(d: StopsData, habitId: string, day: Day, done: boolean): string | undefined {
  const n = stepCount(d, habitId, day);
  const parts = [n.total && (!done || n.done === n.total) ? `${n.done} of ${plural(n.total, 'step')}` : null, d.notes[habitId]?.trim() ? 'Note' : null].filter(Boolean);
  return parts.length ? parts.join('. ') : undefined;
}

export const useStops = persisted('stops', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    addStep: (habitId: string, text: string) => set((s) => {
      const t = text.trim();
      return t ? { steps: { ...s.steps, [habitId]: [...(s.steps[habitId] ?? []), { id: newId(), text: t }] } } : {};
    }),
    removeStep: (habitId: string, stepId: string) => set((s) => ({ steps: { ...s.steps, [habitId]: (s.steps[habitId] ?? []).filter((x) => x.id !== stepId) } })),
    setNote: (habitId: string, note: string) => set((s) => ({ notes: { ...s.notes, [habitId]: note } })),
    /** Tick or untick one step for a day. Returns true when that made every step ticked. */
    toggleStep: (habitId: string, stepId: string, day: Day): boolean => {
      let all = false;
      set((s) => {
        const cur = s.checks[day]?.[habitId] ?? [];
        const next = cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId];
        const steps = s.steps[habitId] ?? [];
        all = !cur.includes(stepId) && steps.length > 0 && steps.every((x) => next.includes(x.id));
        const floor = addDays(day, -KEEP_DAYS);
        const kept = Object.fromEntries(Object.entries(s.checks).filter(([k]) => k >= floor));
        return { checks: { ...kept, [day]: { ...kept[day], [habitId]: next } } };
      });
      return all;
    },
  }),
});
