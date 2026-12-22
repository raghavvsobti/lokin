import type { HeroSet } from '@/theme/themes';

/** Question, the answer in one line, the lesson, and one thing to try today. */
export type LessonRow = readonly [q: string, t: string, l: string, d: string];

export type DeckDef = {
  /** Never changes: progress is saved under it. */
  key: string;
  name: string;
  /** Where the ideas come from. */
  by: string;
  tone: keyof HeroSet;
  group: 'Soul' | 'Mind' | 'People' | 'Money';
  note?: string;
  lessons: readonly LessonRow[];
};

/** One lesson with its place. `id` is `gita:2`, counted from 0. */
export type Lesson = { id: string; deck: DeckDef; n: number; q: string; t: string; l: string; d: string };
