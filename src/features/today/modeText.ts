import type { Mode } from '@/features/habits/types';

export const MODE_CHIP: Record<Mode, string> = { Normal: 'Normal day', Travel: 'Travel day', Sick: 'Sick day', Fasting: 'Fasting day', Holiday: 'Holiday' };

/** The line under each mode on the Modes screen, also the Brief's first morning line. */
export const MODE_SUB: Record<Mode, string> = {
  Normal: 'Everything on',
  Travel: 'Gym and office rest. Local time',
  Sick: 'Only medicine, water and rest',
  Fasting: 'Meal reminders follow your fast',
  Holiday: 'Office rests',
};
