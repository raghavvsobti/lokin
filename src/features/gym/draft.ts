import { create } from 'zustand';

import { DEFAULT_EX, type DayType, type PlanDay, type Split } from './store';

/**
 * The plan GymPlanEdit is editing. In memory only: ExercisePick, opened from the editor with
 * `draft=1`, writes here so a pick waits for Save and goes away on Discard.
 */
export type GymDraft = { split: Split; days: PlanDay[] };

type DraftState = {
  draft: GymDraft | null;
  begin: (d: GymDraft) => void;
  clear: () => void;
  setDays: (fn: (days: PlanDay[]) => PlanDay[]) => void;
  setSplit: (s: Split) => void;
  toggleEx: (day: number, id: string) => void;
  /** Turn a day into another type with that type's default exercises. The split becomes Custom. */
  setDayType: (day: number, type: DayType) => void;
};

export const useGymDraft = create<DraftState>()((set) => ({
  draft: null,
  begin: (d) => set({ draft: { split: d.split, days: d.days.map((x) => ({ ...x, exercises: [...x.exercises] })) } }),
  clear: () => set({ draft: null }),
  setDays: (fn) => set((s) => (s.draft ? { draft: { ...s.draft, days: fn(s.draft.days) } } : s)),
  setSplit: (split) => set((s) => (s.draft ? { draft: { ...s.draft, split } } : s)),
  toggleEx: (day, id) => set((s) => (s.draft ? {
    draft: { ...s.draft, days: s.draft.days.map((d, i) => (i !== day ? d : { ...d, exercises: d.exercises.includes(id) ? d.exercises.filter((x) => x !== id) : [...d.exercises, id] })) },
  } : s)),
  setDayType: (day, type) => set((s) => (s.draft ? {
    draft: { split: 'Custom', days: s.draft.days.map((d, i) => (i === day ? { type, exercises: [...DEFAULT_EX[type]] } : d)) },
  } : s)),
}));
