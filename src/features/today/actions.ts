import type { Modes } from '@/features/habits/types';
import { useToday } from './store';

/** Day modes by day, for streak math in other features. */
export const modeDays = (): Modes => useToday.getState().modeDays;
