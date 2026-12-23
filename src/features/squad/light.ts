/**
 * The light behind the orbit. One small shader for the whole stage: slow ripples leave you and pass each
 * ring, and a ring of light opens where someone lands after a chat. It plays for a few seconds and then
 * holds still, so a page left open costs nothing.
 */

/** Seconds the ripples run after the page opens. */
export const AURA_S = 7;
/** Seconds a landing takes. */
export const LAND_S = 1.1;

export type Landing = { x: number; y: number; tint: string; key: number };

/** How strong the light is at `t` seconds: it rises, holds, and settles on a faint glow that stays. */
export function strength(t: number): number {
  'worklet';
  const up = Math.min(1, Math.max(0, t / 0.8));
  const down = Math.min(1, Math.max(0, (AURA_S - t) / 2.5));
  return 0.3 + 0.7 * up * down;
}

export type Speck = { angle: number; reach: number; size: number; late: number };
const COUNT = 16;
/** The specks thrown out by a landing. Fixed, so every landing looks the same and is easy to test. */
export const SPECKS: readonly Speck[] = Array.from({ length: COUNT }, (_, i) => ({
  angle: (i / COUNT) * Math.PI * 2 + (i % 3) * 0.13, reach: 30 + ((i * 7) % 5) * 7, size: 1.6 + (i % 4) * 0.7, late: (i % 3) * 0.06,
}));

/** Where a speck is at `t` (0..1) of a landing, from the middle of the face. Radius 0 when it is not there. */
export function speckAt(s: Speck, t: number): { x: number; y: number; r: number } {
  'worklet';
  const k = Math.min(1, Math.max(0, (t - s.late) / (1 - s.late)));
  if (k <= 0 || k >= 1) return { x: 0, y: 0, r: 0 };
  const out = 1 - (1 - k) * (1 - k) * (1 - k);
  const d = 16 + s.reach * out;
  return { x: Math.cos(s.angle) * d, y: Math.sin(s.angle) * d + 10 * k * k, r: s.size * (1 - k * k) };
}

export const AURA_SKSL = `
uniform vec2 uMid;
uniform vec2 uRing;
uniform float uT;
uniform float uPower;
uniform vec3 uFresh;
uniform vec3 uSoon;
uniform vec3 uLate;
uniform vec3 uHit;
uniform vec3 uHitTint;

half4 main(vec2 xy) {
  vec2 q = (xy - uMid) / uRing;
  float d = length(q);
  float turn = atan(q.y, q.x);
  vec3 tint = mix(uFresh, uSoon, smoothstep(0.45, 0.72, d));
  tint = mix(tint, uLate, smoothstep(0.72, 0.98, d));

  // Ripples going out from you, bent a hair so they read as light and not as a target.
  float bend = 0.012 * sin(turn * 3.0 + uT * 0.7) + 0.008 * sin(turn * 5.0 - uT * 0.9);
  float wave = 0.5 + 0.5 * sin((d + bend) * 13.0 - uT * 3.1);
  wave = pow(wave, 5.0);
  float hold = smoothstep(1.16, 0.86, d) * smoothstep(0.12, 0.34, d);
  float glow = exp(-d * d * 2.6) * 0.3;
  float a = (wave * 0.42 * hold + glow) * uPower;
  vec3 col = tint * a;

  // The landing: a thin ring of light opening from the face.
  float on = step(0.001, uHit.z) * step(uHit.z, 0.999);
  float far = length(xy - uHit.xy);
  float r = 14.0 + 46.0 * (1.0 - pow(1.0 - uHit.z, 3.0));
  float ring = exp(-pow((far - r) / 4.0, 2.0)) * (1.0 - uHit.z) * on;
  col += uHitTint * ring * 0.9;
  a = clamp(a + ring * 0.9, 0.0, 1.0);
  return half4(half3(min(col, vec3(a))), a);
}
`;
