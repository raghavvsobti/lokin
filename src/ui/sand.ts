/**
 * Sand titles: the physics behind `SandText`. Pure functions, run as
 * worklets on the UI thread on Android and as plain code in tests.
 *
 * A word is drawn once, its inked pixels become grains, and each grain has a
 * home. At rest a spring holds every grain at home. A shake makes the sand
 * loose: grains get a kick, fall with the phone's tilt and pile on the floor
 * of the box, then the spring returns as `loose` fades and they settle back
 * into the letters.
 */

/** Grains: home, position and velocity, flat as x, y pairs. */
export type SandState = { home: number[]; p: number[]; v: number[] };

/** One frame's world: the box, gravity from the tilt (layout units per second squared), how loose the sand is (0 to 1), and the frame time. */
export type SandWorld = { width: number; height: number; gx: number; gy: number; loose: number; dt: number };

export type Vec3 = { x: number; y: number; z: number };

/** Pull toward home, per second squared per unit of distance. */
const SPRING = 90;
/** How much speed survives one second. */
const DRAG_SETTLED = 0.0008;
const DRAG_LOOSE = 0.25;
/** How much speed a grain keeps when it hits a wall. */
const BOUNCE = 0.25;
/** A change in acceleration this big (m/s²) between two readings is a shake. */
const SHAKE = 9;

/**
 * Inked pixels of an RGBA picture as grain homes, in layout units.
 * `step` is the gap between samples in pixels, `density` the pixels per layout unit.
 */
export function sampleGrains(rgba: Uint8Array, width: number, height: number, step: number, density: number): Float32Array {
  const out: number[] = [];
  const s = Math.max(1, Math.round(step));
  for (let y = 0; y < height; y += s) {
    for (let x = 0; x < width; x += s) {
      if (rgba[(y * width + x) * 4 + 3] > 127) out.push(x / density, y / density);
    }
  }
  return new Float32Array(out);
}

export function makeSand(home: ArrayLike<number>): SandState {
  const h = Array.from(home);
  return { home: h, p: h.slice(), v: h.map(() => 0) };
}

/** True when the change between two accelerometer readings is a shake, not a tilt. */
export function isShake(prev: Vec3, now: Vec3): boolean {
  'worklet';
  const dx = now.x - prev.x, dy = now.y - prev.y, dz = now.z - prev.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) > SHAKE;
}

/** Throw every grain in a random direction, harder the stronger the shake. */
export function kickSand(s: SandState, strength: number): void {
  'worklet';
  for (let i = 0; i < s.v.length; i += 2) {
    const a = Math.random() * Math.PI * 2;
    const m = strength * (0.4 + Math.random() * 0.6);
    s.v[i] += Math.cos(a) * m;
    s.v[i + 1] += Math.sin(a) * m - strength * 0.3;
  }
}

/** Advance every grain one frame. */
export function stepSand(s: SandState, w: SandWorld): void {
  'worklet';
  const k = SPRING * (1 - w.loose) * (1 - w.loose);
  const drag = Math.pow(DRAG_SETTLED + (DRAG_LOOSE - DRAG_SETTLED) * w.loose, w.dt);
  const ax = w.gx * w.loose, ay = w.gy * w.loose;
  for (let i = 0; i < s.p.length; i += 2) {
    let vx = (s.v[i] + ((s.home[i] - s.p[i]) * k + ax) * w.dt) * drag;
    let vy = (s.v[i + 1] + ((s.home[i + 1] - s.p[i + 1]) * k + ay) * w.dt) * drag;
    let x = s.p[i] + vx * w.dt;
    let y = s.p[i + 1] + vy * w.dt;
    if (x < 0) { x = 0; vx = -vx * BOUNCE; } else if (x > w.width) { x = w.width; vx = -vx * BOUNCE; }
    if (y < 0) { y = 0; vy = -vy * BOUNCE; } else if (y > w.height) { y = w.height; vy = -vy * BOUNCE; }
    s.p[i] = x; s.p[i + 1] = y; s.v[i] = vx; s.v[i + 1] = vy;
  }
}

/** True when every grain is home and still, so the frame loop can stop. */
export function settled(s: SandState): boolean {
  'worklet';
  for (let i = 0; i < s.p.length; i++) {
    if (Math.abs(s.p[i] - s.home[i]) > 0.3 || Math.abs(s.v[i]) > 1) return false;
  }
  return true;
}
