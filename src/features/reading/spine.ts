import { HERO } from '@/theme';

const COLORS = [HERO.pop, HERO.rose, HERO.sky, HERO.butter, HERO.sand, HERO.mint] as const;

/** Shelf spine for a book: width follows the page count, height and colour follow the title. */
export function spineOf(title: string, pages: number): { w: number; h: number; bg: string } {
  let hash = 7;
  for (let i = 0; i < title.length; i++) hash = (hash * 33 + title.charCodeAt(i)) | 0;
  const h = Math.abs(hash);
  return {
    w: Math.max(26, Math.min(56, Math.round(24 + pages / 18))),
    h: 120 + (h % 5) * 8,
    bg: COLORS[h % COLORS.length],
  };
}

/** The line under the shelf. */
export function shelfLine(done: number, goal: number): string {
  if (done <= 0) return 'Zero books. The shelf is judging nobody.';
  if (done > goal) return `${done} of ${goal}. Overachiever.`;
  if (done === goal) return `${done} of ${goal}. Goal done. Go outside.`;
  if (done * 2 === goal) return `${done} of ${goal}. Halfway, nice.`;
  if (done === 1) return `${done} of ${goal}. A start.`;
  return `${done} of ${goal}. Keep going.`;
}

export const SHELF_GAP = 4;
export const SHELF_PAD = 12;
/** Spines never shrink below this fraction of their width (40 percent). Past it the shelf wraps to a second row. */
const MIN_SCALE = 0.4;

/** The scale that fits every spine on one row, or 1 when they already fit. */
export function shelfScale(widths: readonly number[], avail: number): number {
  if (!widths.length || avail <= 0) return 1;
  const room = avail - SHELF_PAD * 2 - SHELF_GAP * (widths.length - 1) - 12;
  const total = widths.reduce((a, b) => a + b, 0);
  return Math.max(MIN_SCALE, Math.min(1, room / total));
}
