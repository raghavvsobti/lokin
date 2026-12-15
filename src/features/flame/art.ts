import type { Mood } from './mood';

/** The character is drawn on a 64 by 64 grid, standing on y = 52. Flat shapes, one dark outline. */
export const GRID = 64;
export const INK = '#17140f';
/** Where the feet are. Moods scale from here, so a smaller flame sits on the same ground. */
export const BASE = { x: 32, y: 52 } as const;

/** One flat shape: a path with a fill and/or an outline. */
export type Shape = { d: string; fill?: string; stroke?: string; sw?: number };

export type Look = {
  /** Size of the whole flame against the grid. */
  k: number;
  /** Drawn in order: body first. */
  shapes: Shape[];
  /** Floating z marks, drawn apart so the animation can lift them. */
  zs: Shape[];
  /** The disc colour behind the flame on the design (section 6 of spark-design.html). */
  disc: string;
};

const BODY = 'M32 4C34 14 48 20 48 36A16 16 0 0 1 16 36C16 30 19 27 22 24C22 29 25 31 27 31C25 20 28 12 32 4Z';
const BELLY = 'M32 31C38 35 41 39 41 42A9 9 0 0 1 23 42C23 39 26 35 32 31Z';

const dot = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

const body = (fill: string): Shape => ({ d: BODY, fill, stroke: INK, sw: 1.8 });
const belly = (fill: string): Shape => ({ d: BELLY, fill });
const eyes = (r: number, y = 38.5): Shape[] => [{ d: dot(28.2, y, r), fill: INK }, { d: dot(35.8, y, r), fill: INK }];
const spark = (d: string): Shape => ({ d, fill: '#ffd447', stroke: INK, sw: 1.2 });

/** The four looks. Eyes and mouth change with the mood. */
export const LOOKS: Record<Mood, Look> = {
  blazing: {
    k: 1, disc: '#ffd447', zs: [],
    shapes: [
      body('#ff5c39'), belly('#ffd447'),
      ...eyes(2),
      { d: dot(29.2, 37.8, 0.7), fill: '#fbf8f1' }, { d: dot(36.8, 37.8, 0.7), fill: '#fbf8f1' },
      { d: 'M29 43.5Q32 47.5 35 43.5', stroke: INK, sw: 1.7 },
      { d: dot(24.6, 42.2, 1.5), fill: '#ff9a7a' }, { d: dot(39.4, 42.2, 1.5), fill: '#ff9a7a' },
      spark('M52 12l1.6 3.4L57 17l-3.4 1.6L52 22l-1.6-3.4L47 17l3.4-1.6Z'),
    ],
  },
  warm: {
    k: 0.9, disc: '#f0c892', zs: [],
    shapes: [
      body('#ff9a7a'), belly('#ffd9c9'),
      ...eyes(1.9),
      { d: 'M29.5 44.2H34.5', stroke: INK, sw: 1.7 },
    ],
  },
  shivering: {
    k: 0.78, disc: '#92c7ff', zs: [],
    shapes: [
      body('#dff0ff'), belly('#ffffff'),
      { d: dot(28.2, 38.5, 2.8), fill: '#ffffff', stroke: INK, sw: 1.2 }, { d: dot(35.8, 38.5, 2.8), fill: '#ffffff', stroke: INK, sw: 1.2 },
      { d: dot(28.6, 39, 1.2), fill: INK }, { d: dot(35.4, 39, 1.2), fill: INK },
      { d: 'M28 45.5q1.3-1.8 2.7 0t2.6 0t2.7 0', stroke: INK, sw: 1.6 },
      { d: 'M9 30q-2 6 0 12M5 33q-1.5 4.5 0 9', stroke: '#6fa8e8', sw: 1.8 },
      { d: 'M55 30q2 6 0 12M59 33q1.5 4.5 0 9', stroke: '#6fa8e8', sw: 1.8 },
      { d: 'M46 18q3.4 4.4 0 7q-3.4-2.6 0-7Z', fill: '#92c7ff', stroke: INK, sw: 1.1 },
    ],
  },
  asleep: {
    k: 0.62, disc: '#141833',
    shapes: [
      body('#8c87ab'), belly('#a9a5c6'),
      { d: 'M25.6 39.2q2.6 2.6 5.2 0', stroke: INK, sw: 1.7 }, { d: 'M33.2 39.2q2.6 2.6 5.2 0', stroke: INK, sw: 1.7 },
      { d: 'M30.2 45q1.8 1.6 3.6 0', stroke: INK, sw: 1.5 },
    ],
    zs: [
      { d: 'M46 8h7l-7 8h7', stroke: '#6f6a8a', sw: 2.2 },
      { d: 'M55 2h4.6l-4.6 5.4h4.6', stroke: '#6f6a8a', sw: 1.8 },
    ],
  },
};

/** What a screen reader says. */
export const moodLabel = (m: Mood): string => `Flame, ${m}`;

/** Keep the outline the same weight on screen however small the flame is drawn. */
export const swOf = (sw: number, k: number): number => sw / k;
