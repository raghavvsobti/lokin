import { dot, FLICK, FLICK_EYES, FLICK_GLINTS, FLICK_LINE, flickInk, type FlickInk } from '@/theme/flick';
import { themeOf } from '@/theme/themes';

import type { Mood } from './mood';

/** Flick is drawn on a 64 by 64 grid, standing on y = 52. Flat shapes, one dark outline. The shapes are in `@/theme/flick`. */
export const GRID = 64;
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
  /** The disc colour behind the flame. */
  disc: string;
};

const spark = (d: string, line: string): Shape => ({ d, fill: '#ffd447', stroke: line, sw: 1.2 });

/** The four looks in one theme's colours. Eyes and mouth change with the mood. */
export function looksOf(i: FlickInk): Record<Mood, Look> {
  const line = i.line;
  const body = (fill: string): Shape => ({ d: FLICK.body, fill, stroke: line, sw: FLICK_LINE });
  const belly = (fill: string): Shape => ({ d: FLICK.belly, fill });
  const eyes: Shape[] = [{ d: FLICK_EYES, fill: line }, { d: FLICK_GLINTS, fill: '#fbf8f1' }];
  return {
    blazing: {
      k: 1, disc: i.disc, zs: [],
      shapes: [
        body(i.body), belly(i.belly), ...eyes,
        { d: FLICK.grin, fill: line, stroke: line, sw: 0.9 },
        spark('M52 12l1.6 3.4L57 17l-3.4 1.6L52 22l-1.6-3.4L47 17l3.4-1.6Z', line),
      ],
    },
    warm: {
      k: 0.9, disc: i.warmDisc, zs: [],
      shapes: [
        body(i.warmBody), belly(i.warmBelly), ...eyes,
        { d: FLICK.smirk, stroke: line, sw: 2.05 }, { d: FLICK.brow, stroke: line, sw: 1.62 },
      ],
    },
    shivering: {
      k: 0.78, disc: '#92c7ff', zs: [],
      shapes: [
        body('#dff0ff'), belly('#ffffff'),
        { d: dot(26.87, 34.45, 3.4) + dot(37.13, 34.45, 3.4), fill: '#ffffff', stroke: line, sw: 1.3 },
        { d: dot(27.52, 35.04, 1.35) + dot(36.48, 35.04, 1.35), fill: line },
        { d: FLICK.shake, stroke: line, sw: 1.73 },
        { d: 'M8 30q-2 6 0 12M4 33q-1.5 4.5 0 9', stroke: '#6fa8e8', sw: 1.8 },
        { d: 'M56 30q2 6 0 12M60 33q1.5 4.5 0 9', stroke: '#6fa8e8', sw: 1.8 },
        { d: 'M50 14q3.4 4.4 0 7q-3.4-2.6 0-7Z', fill: '#92c7ff', stroke: line, sw: 1.1 },
      ],
    },
    asleep: {
      k: 0.62, disc: '#141833',
      shapes: [
        body('#8c87ab'), belly('#b9b5d4'),
        { d: FLICK.lids, stroke: line, sw: 1.94 }, { d: FLICK.calm, stroke: line, sw: 1.84 },
      ],
      zs: [
        { d: 'M46 8h7l-7 8h7', stroke: '#7a75a0', sw: 2.2 },
        { d: 'M55 2h4.6l-4.6 5.4h4.6', stroke: '#7a75a0', sw: 1.8 },
      ],
    },
  };
}

/** The looks in Bodega, the first theme. */
export const LOOKS: Record<Mood, Look> = looksOf(flickInk(themeOf('bodega')));

/** What a screen reader says. */
export const moodLabel = (m: Mood): string => `Flick, ${m}`;

/** Keep the outline the same weight on screen however small the flame is drawn. */
export const swOf = (sw: number, k: number): number => sw / k;
