/** Pure decisions behind the sheet drag, the toast swipe and the number count. Plain JS: nothing here runs in a worklet. */

/** Drag past this many px (or flick faster than `FLICK`) and a sheet leaves. */
export const SHEET_DISMISS = 120;
const FLICK = 0.8;
/** Swipe past this many px (or fling faster than `FLING`) and a toast leaves. */
export const TOAST_SWIPE = 80;
const FLING = 0.6;

/** What to do when a finger lifts after dragging a sheet down by `dy` px at `vy` px per ms. */
export function sheetVerdict(dy: number, vy: number): 'dismiss' | 'settle' {
  return dy > SHEET_DISMISS || (dy > 8 && vy > FLICK) ? 'dismiss' : 'settle';
}

/** True when a sideways swipe of `dx` px at `vx` px per ms should dismiss a toast. */
export function swipeVerdict(dx: number, vx: number): boolean {
  return Math.abs(dx) > TOAST_SWIPE || Math.abs(vx) > FLING;
}

/** The value `t` (0..1) of the way from `from` to `to`, eased out. Lands exactly on `to` at 1 or more. */
export function countAt(from: number, to: number, t: number): number {
  if (t >= 1) return to;
  if (t <= 0) return from;
  const e = 1 - (1 - t) ** 3;
  return from + (to - from) * e;
}
