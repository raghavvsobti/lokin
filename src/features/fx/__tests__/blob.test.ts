import { blobPath, lerpColor, MOOD_LOOK, moodLook } from '../blob-shape';

describe('mood blob shape', () => {
  it('FX-Blob-01 the path is closed and has one curve per point', () => {
    const d = blobPath(MOOD_LOOK.Good.radii, 100, 100, 80);
    expect(d.startsWith('M')).toBe(true);
    expect(d.trim().endsWith('Z')).toBe(true);
    expect((d.match(/C/g) ?? []).length).toBe(MOOD_LOOK.Good.radii.length);
  });
  it('FX-Blob-02 every mood has its own shape and colour', () => {
    const shapes = new Set((['Good', 'Okay', 'Low'] as const).map((m) => MOOD_LOOK[m].radii.join()));
    const colors = new Set((['Good', 'Okay', 'Low'] as const).map((m) => MOOD_LOOK[m].color));
    expect(shapes.size).toBe(3);
    expect(colors.size).toBe(3);
  });
  it('FX-Blob-03 no mood yet falls back to the sleepy look', () => {
    expect(moodLook(null)).toBe(MOOD_LOOK.none);
    expect(moodLook('Low')).toBe(MOOD_LOOK.Low);
  });
  it('FX-Blob-04 colours blend halfway and clamp at the ends', () => {
    expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(lerpColor('#102030', '#ffffff', 0)).toBe('#102030');
    expect(lerpColor('#102030', '#ffffff', 2)).toBe('#ffffff');
  });
});
