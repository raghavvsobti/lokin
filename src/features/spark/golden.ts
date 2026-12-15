/**
 * Golden hour: one hour a day, picked from the day itself, between 8:00 and 21:00. Everything done
 * inside it pays double. Pure, so every phone agrees without sharing anything.
 */
import type { Day, Min } from '@/lib/time';

export type Golden = { day: Day; startMin: Min; endMin: Min };

/** The earliest start and the latest start: the hour must end by 21:00. */
export const GOLDEN_FIRST: Min = 8 * 60;
export const GOLDEN_LAST: Min = 20 * 60;
/** Starts fall on a quarter of an hour. */
const STEP = 15;

/** A small stable hash of a text, 0 to 2^32. */
export function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}

/** The golden hour of a day. The same day always gives the same hour. */
export function goldenOf(day: Day): Golden {
  const slots = (GOLDEN_LAST - GOLDEN_FIRST) / STEP + 1;
  const startMin = GOLDEN_FIRST + (hashOf(`golden:${day}`) % slots) * STEP;
  return { day, startMin, endMin: startMin + 60 };
}

/** Is a minute of the day inside the golden hour? */
export const inGolden = (g: Golden, min: Min): boolean => min >= g.startMin && min < g.endMin;
