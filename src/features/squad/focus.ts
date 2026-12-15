/**
 * Framing for a person's photo in its circle. `x` and `y` are the point of the picture, 0 to 1, that sits
 * in the middle of the circle. `zoom` is 1 for the plain cover crop and grows up to 4. All of it is maths on
 * the picture's shape, so the same focus frames the face at every size.
 */
export type Focus = { x: number; y: number; zoom: number };
export type Shape = { w: number; h: number };
export type Layout = { width: number; height: number; left: number; top: number };

/** What a photo with no saved focus has always shown: the middle, no zoom. */
export const DEFAULT_FOCUS: Focus = { x: 0.5, y: 0.5, zoom: 1 };
export const MAX_ZOOM = 4;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** How many circles wide and tall the picture is at this zoom. The short side is exactly `zoom`. */
function span(img: Shape, zoom: number) {
  return { sx: zoom * Math.max(1, img.w / img.h), sy: zoom * Math.max(1, img.h / img.w) };
}

/** Keeps zoom in range and the point far enough from the edges that the circle has picture everywhere. */
export function clampFocus(img: Shape, f: Focus): Focus {
  const zoom = Number.isFinite(f.zoom) ? clamp(f.zoom, 1, MAX_ZOOM) : 1;
  const { sx, sy } = span(img, zoom);
  const x = Number.isFinite(f.x) ? clamp(f.x, 0.5 / sx, 1 - 0.5 / sx) : 0.5;
  const y = Number.isFinite(f.y) ? clamp(f.y, 0.5 / sy, 1 - 0.5 / sy) : 0.5;
  return { x, y, zoom };
}

/** Size and position of the picture inside a circle of `size`, so the focus point is in the middle. */
export function focusLayout(img: Shape, size: number, focus: Focus): Layout {
  const f = clampFocus(img, focus);
  const { sx, sy } = span(img, f.zoom);
  const width = size * sx;
  const height = size * sy;
  return { width, height, left: size / 2 - f.x * width, top: size / 2 - f.y * height };
}

/** The focus after the picture was dragged `dx`, `dy` pixels inside a circle of `size`. */
export function dragFocus(img: Shape, size: number, from: Focus, dx: number, dy: number): Focus {
  const { width, height } = focusLayout(img, size, from);
  const f = clampFocus(img, from);
  return clampFocus(img, { ...f, x: f.x - dx / width, y: f.y - dy / height });
}

/** The focus at a new zoom, keeping the same point where it fits. */
export function zoomFocus(img: Shape, from: Focus, zoom: number): Focus {
  return clampFocus(img, { ...from, zoom });
}
