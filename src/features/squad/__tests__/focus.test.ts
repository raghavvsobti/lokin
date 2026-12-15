import { clampFocus, dragFocus, DEFAULT_FOCUS, focusLayout, zoomFocus, MAX_ZOOM } from '../focus';

const wide = { w: 2000, h: 1000 };
const tall = { w: 1000, h: 3000 };
const sq = { w: 800, h: 800 };

describe('CROP focus maths', () => {
  it('CROP-01 the default focus is the old cover crop: centred, no zoom', () => {
    expect(focusLayout(wide, 100, DEFAULT_FOCUS)).toEqual({ width: 200, height: 100, left: -50, top: 0 });
    expect(focusLayout(tall, 100, DEFAULT_FOCUS)).toEqual({ width: 100, height: 300, left: 0, top: -100 });
    expect(focusLayout(sq, 100, DEFAULT_FOCUS)).toEqual({ width: 100, height: 100, left: 0, top: 0 });
  });

  it('CROP-02 the chosen point lands in the middle of the circle at any size and zoom', () => {
    const f = { x: 0.6, y: 0.4, zoom: 2 };
    for (const size of [40, 96, 240]) {
      const l = focusLayout(tall, size, f);
      expect(l.left + f.x * l.width).toBeCloseTo(size / 2, 6);
      expect(l.top + f.y * l.height).toBeCloseTo(size / 2, 6);
    }
  });

  it('CROP-03 zoom makes the image bigger by that factor', () => {
    const a = focusLayout(wide, 100, DEFAULT_FOCUS);
    const b = focusLayout(wide, 100, { x: 0.5, y: 0.5, zoom: 2 });
    expect(b.width).toBe(a.width * 2);
    expect(b.height).toBe(a.height * 2);
  });

  it('CROP-04 a point too near the edge is pulled in so the circle is always full of picture', () => {
    const c = clampFocus(wide, { x: 0, y: 1, zoom: 1 });
    expect(c.x).toBeCloseTo(0.25);
    expect(c.y).toBe(0.5);
    const l = focusLayout(wide, 100, { x: 0, y: 0, zoom: 1 });
    expect(l.left).toBeLessThanOrEqual(0);
    expect(l.left + l.width).toBeGreaterThanOrEqual(100);
    expect(l.top).toBeLessThanOrEqual(0);
    expect(l.top + l.height).toBeGreaterThanOrEqual(100);
  });

  it('CROP-05 zoom is kept between 1 and the maximum', () => {
    expect(clampFocus(sq, { x: 0.5, y: 0.5, zoom: 0.2 }).zoom).toBe(1);
    expect(clampFocus(sq, { x: 0.5, y: 0.5, zoom: 99 }).zoom).toBe(MAX_ZOOM);
    expect(clampFocus(sq, { x: 0.5, y: 0.5, zoom: NaN }).zoom).toBe(1);
  });

  it('CROP-06 dragging the picture right moves the focus left, in pixels of the circle', () => {
    const f = dragFocus(tall, 100, { x: 0.5, y: 0.5, zoom: 2 }, 20, -30);
    // The image is 200 by 600 at this zoom.
    expect(f.x).toBeCloseTo(0.5 - 20 / 200);
    expect(f.y).toBeCloseTo(0.5 + 30 / 600);
  });

  it('CROP-07 dragging cannot leave the picture', () => {
    const f = dragFocus(sq, 100, DEFAULT_FOCUS, 500, 500);
    expect(f).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    const z = dragFocus(sq, 100, { x: 0.5, y: 0.5, zoom: 2 }, 5000, 5000);
    expect(z.x).toBeCloseTo(0.25);
    expect(z.y).toBeCloseTo(0.25);
  });

  it('CROP-08 zooming out pulls the focus back inside', () => {
    const f = zoomFocus(sq, { x: 0.9, y: 0.1, zoom: 4 }, 1);
    expect(f).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  });
});
