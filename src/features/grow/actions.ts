import { useGrow } from './store';

/** Cross-feature entry: the Goals "Skill" tab adds a skill here, with its practice per week and nudge. */
export function addSkill(input: { name: string; targetHours: number; perWeek: number; nudge: { min: number; days: boolean[] } | null }): string {
  return useGrow.getState().addSkill(input.name, input.targetHours, { perWeek: input.perWeek, nudge: input.nudge });
}
