import { useGrow } from './store';

/** Cross-feature entry: the Goals "Skill" tab adds a skill here. Per-week and nudge are the GROW group's to store. */
export function addSkill(input: { name: string; targetHours: number; perWeek: number; nudge: { min: number; days: boolean[] } | null }): string {
  return useGrow.getState().addSkill(input.name, input.targetHours);
}
