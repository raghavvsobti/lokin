import type { Spot } from './logic';

/**
 * The Earth view of the map: the maths that turns a spot into a point on a drawn sphere, and
 * the zoom numbers where the sphere hands over to the flat street map and back. The drawing is
 * `Globe.native.tsx`. Zoom here means the same as on the flat map: one more is twice as close.
 */

/** The furthest out: the whole planet with space around it. */
export const GLOBE_MIN = 0.35;
/** Pinch in past this on the globe and the street map takes over. */
export const DIVE_AT = 3.1;
/** The street map never goes further out than this. At this zoom the globe takes over. */
export const FLAT_MIN = 3;
/** The street map settles at or under this: show the globe. */
export const RISE_AT = 3.25;
/** A saved view closer than this opens on the streets. Further out it opens on the globe. */
export const EARTH_UNDER = 4;
/** How many warm spots the globe shader glows for. */
export const HEAT_MAX = 12;
/** The furthest the globe tilts toward a pole, in degrees. */
export const LAT_MAX = 80;

const RAD = Math.PI / 180;

/** The sphere's radius on screen at a zoom. A flat map is 512 px around the world at zoom 0. */
export function radiusFor(zoom: number): number {
  'worklet';
  return (512 * Math.pow(2, zoom)) / (2 * Math.PI);
}

export function zoomForRadius(r: number): number {
  return Math.log2((r * 2 * Math.PI) / 512);
}

/** The zoom that shows the whole planet, a little smaller than the box it sits in. */
export function homeZoom(width: number, height: number): number {
  const side = Math.max(120, Math.min(width, height));
  return Math.max(GLOBE_MIN, zoomForRadius(side * 0.36));
}

const cosLat = (lat: number): number => Math.max(0.2, Math.cos(lat * RAD));

/** The street-map zoom that draws the ground under `lat` at the same size as the globe does. */
export const flatZoomFor = (globeZoom: number, lat: number): number => globeZoom + Math.log2(cosLat(lat));
/** The other way: the globe zoom that matches a street-map zoom at `lat`. */
export const globeZoomFor = (flatZoom: number, lat: number): number => flatZoom - Math.log2(cosLat(lat));

/** Longitude in -180..180. */
export function wrapLng(lng: number): number {
  'worklet';
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

/** The short way round from one longitude to another, as a signed number of degrees. */
export function lngDelta(from: number, to: number): number {
  'worklet';
  return wrapLng(to - from);
}

/**
 * Where a spot lands on the drawn globe, as an offset from the globe's middle in px (y down).
 * `depth` is 1 dead centre, 0 on the rim and negative on the far side.
 */
export function project(lat: number, lng: number, lookLat: number, lookLng: number, r: number): { x: number; y: number; depth: number } {
  'worklet';
  const k = Math.PI / 180;
  const p = lat * k;
  const p0 = lookLat * k;
  const dl = (lng - lookLng) * k;
  const cp = Math.cos(p);
  const x = cp * Math.sin(dl);
  const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * cp * Math.cos(dl);
  const depth = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * cp * Math.cos(dl);
  return { x: x * r, y: -y * r, depth };
}

/** A spot as a point on a ball of radius 1: y is north, z comes out where latitude and longitude are both 0. */
export function unitOf(s: Spot): [number, number, number] {
  const p = s.lat * RAD;
  const l = s.lng * RAD;
  return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)];
}

/**
 * The warm spots for the shader: one per place people sit, heavier where several share it.
 * Each is x, y, z on the unit ball times its weight, flat in one list of `HEAT_MAX` triples.
 */
export function heatUniform(spots: readonly (Spot & { n?: number })[]): { list: number[]; n: number } {
  const cells = new Map<string, { at: Spot; n: number }>();
  for (const s of spots) {
    const key = `${Math.round(s.lat)},${Math.round(s.lng)}`;
    const cell = cells.get(key);
    if (cell) cell.n += s.n ?? 1;
    else cells.set(key, { at: s, n: s.n ?? 1 });
  }
  const top = [...cells.values()].sort((a, b) => b.n - a.n).slice(0, HEAT_MAX);
  const list: number[] = [];
  for (const c of top) {
    const w = Math.min(2.2, 0.75 + 0.35 * c.n);
    const [x, y, z] = unitOf(c.at);
    list.push(x * w, y * w, z * w);
  }
  while (list.length < HEAT_MAX * 3) list.push(0);
  return { list, n: top.length };
}

/**
 * The view that shows every spot on the globe: looking at their middle, pulled back far enough
 * that the furthest one sits inside the box. Null with no spots.
 */
export function fitGlobe(spots: readonly Spot[], width: number, height: number): { lat: number; lng: number; zoom: number } | null {
  if (!spots.length) return null;
  let x = 0, y = 0, z = 0;
  for (const s of spots) { const u = unitOf(s); x += u[0]; y += u[1]; z += u[2]; }
  const len = Math.hypot(x, y, z);
  // People spread evenly round the planet have no middle. Look at the first one.
  const mid: Spot = len < 1e-6 ? spots[0]! : { lat: Math.asin(y / len) / RAD, lng: Math.atan2(x, z) / RAD };
  const m = unitOf(mid);
  let far = 0;
  for (const s of spots) { const u = unitOf(s); far = Math.max(far, Math.acos(Math.max(-1, Math.min(1, u[0] * m[0] + u[1] * m[1] + u[2] * m[2])))); }
  const home = homeZoom(width, height);
  const lat = Math.max(-LAT_MAX, Math.min(LAT_MAX, mid.lat));
  if (far > 1.1) return { lat, lng: mid.lng, zoom: home };
  // The furthest spot should sit about a third of the box from the middle.
  const reach = Math.min(width, height) * 0.34;
  const r = reach / Math.max(0.08, Math.sin(far));
  return { lat, lng: mid.lng, zoom: Math.max(home, Math.min(DIVE_AT - 0.35, zoomForRadius(r))) };
}

/** True when a box this wide is better seen on the globe than on the flat map. */
export function wantsGlobe(bounds: readonly [number, number, number, number]): boolean {
  const [w, s, e, n] = bounds;
  return e - w > 70 || n - s > 50;
}

/** How far the street map leans back at a zoom, in degrees. Flat from far out, leaning among buildings. */
export function pitchFor(zoom: number): number {
  if (zoom <= 12) return 0;
  return Math.round(Math.min(60, (zoom - 12) * 19));
}

/* ---------- the look ---------- */

export type GlobeLook = { ocean: string; shelf: string; land: string; landLit: string; border: string; glow: string };

/** Night is the dark theme, day the light one. Space behind is dark in both. `land` and `ocean` match `farLand` and `farWater` in the street style. */
export const GLOBE_LOOKS: Record<'night' | 'day', GlobeLook> = {
  night: { ocean: '#070d22', shelf: '#11305c', land: '#1c7c8c', landLit: '#3fc4b0', border: '#0c3350', glow: '#bfe3ff' },
  day: { ocean: '#1d5fd0', shelf: '#58b4f5', land: '#63c27a', landLit: '#c4ee9a', border: '#2f8b5b', glow: '#d9f0ff' },
};

/** `#rrggbb` as three numbers 0..1, the way a shader wants a colour. */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * The globe, drawn per pixel on the GPU. `uEarth` is `assets/map/earth.webp`: red is land (soft
 * edged, so the coast stays sharp at any size), green is country borders, blue is a wide blur of
 * land used to light the shallow water near a coast.
 */
export const GLOBE_SKSL = `
uniform shader uEarth;
uniform vec2 uCenter;
uniform float uR;
uniform vec2 uLook;
uniform vec2 uTex;
uniform vec3 uOcean;
uniform vec3 uShelf;
uniform vec3 uLand;
uniform vec3 uLandLit;
uniform vec3 uBorder;
uniform vec3 uGlow;
uniform vec3 uHeat[${HEAT_MAX}];
uniform float uHeatN;

const float PI = 3.14159265;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 stars(vec2 xy) {
  vec3 c = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float cell = k == 0 ? 34.0 : 71.0;
    vec2 q = xy + uLook.yx * vec2(-60.0, 46.0) * (k == 0 ? 0.6 : 1.0);
    vec2 g = floor(q / cell);
    float h = hash(g + float(k) * 17.0);
    vec2 at = (g + vec2(hash(g + 3.1), hash(g + 9.7))) * cell;
    float d = length(q - at);
    float size = k == 0 ? 1.25 : 2.1;
    float on = step(k == 0 ? 0.55 : 0.72, h);
    c += on * smoothstep(size, 0.0, d) * (0.45 + 0.55 * hash(g + 5.5)) * vec3(0.88, 0.93, 1.0);
  }
  return c;
}

vec3 ramp(float h) {
  vec3 a = vec3(0.10, 0.85, 0.72);
  vec3 b = vec3(0.55, 0.92, 0.25);
  vec3 c = vec3(1.00, 0.86, 0.12);
  vec3 d = vec3(1.00, 0.22, 0.10);
  vec3 col = mix(a, b, smoothstep(0.22, 0.5, h));
  col = mix(col, c, smoothstep(0.48, 0.78, h));
  return mix(col, d, smoothstep(0.8, 1.12, h));
}

half4 main(vec2 xy) {
  vec2 p = (xy - uCenter) / uR;
  p.y = -p.y;
  float d = length(p);
  vec3 col = vec3(0.012, 0.016, 0.035) + stars(xy);

  // The air: a soft ring of light just outside the rim.
  float air = exp(-max(d - 1.0, 0.0) * mix(26.0, 9.0, clamp(uR / 600.0, 0.0, 1.0)));
  col += uGlow * air * 0.55 * step(1.0, d);
  if (d >= 1.0 + 1.5 / uR) { return half4(half3(col), 1.0); }

  float z = sqrt(max(0.0, 1.0 - d * d));
  vec3 n = vec3(p, z);
  float sl = sin(uLook.x);
  float cl = cos(uLook.x);
  float ey = n.y * cl + n.z * sl;
  float vz = n.z * cl - n.y * sl;
  float lat = asin(clamp(ey, -1.0, 1.0));
  float lng = uLook.y + atan(n.x, vz);
  vec2 uv = vec2(fract(lng / (2.0 * PI) + 0.5), clamp(0.5 - lat / PI, 0.001, 0.999));
  vec3 t = uEarth.eval(uv * uTex).rgb;

  // Texels per screen px decide how hard the coast edge can be.
  float soft = clamp(26.0 / uR, 0.02, 0.22);
  float land = smoothstep(0.5 - soft, 0.5 + soft, t.r);

  vec3 light = normalize(vec3(-0.45, 0.55, 0.72));
  float lit = clamp(dot(n, light), 0.0, 1.0);
  vec3 sea = mix(uOcean, uShelf, smoothstep(0.02, 0.75, t.b) * 0.85);
  sea += uShelf * pow(lit, 6.0) * 0.18;
  vec3 ground = mix(uLand, uLandLit, lit * 0.65 + 0.12);
  float border = t.g * land * smoothstep(170.0, 420.0, uR) * 0.8;
  ground = mix(ground, uBorder, border);
  vec3 surf = mix(sea, ground, land);
  surf *= 0.5 + 0.5 * pow(z, 0.45);
  surf *= 0.72 + 0.28 * lit;

  // Warm spots where your people are.
  float sy = sin(uLook.y);
  float cy = cos(uLook.y);
  vec3 e = vec3(n.x * cy + vz * sy, ey, vz * cy - n.x * sy);
  float k = clamp(uR * 0.9, 110.0, 1500.0);
  float heat = 0.0;
  for (int i = 0; i < ${HEAT_MAX}; i++) {
    vec3 hv = uHeat[i];
    float w = length(hv);
    float on = step(float(i) + 0.5, uHeatN) * step(0.001, w);
    float c = dot(e, hv / max(w, 0.001));
    heat += on * w * exp(-(1.0 - c) * k);
  }
  heat = pow(min(heat, 1.5), 0.62);
  surf = mix(surf, ramp(heat), smoothstep(0.06, 0.62, heat) * 0.84);
  surf += ramp(heat) * smoothstep(0.6, 1.2, heat) * 0.2;

  // Air again, on the inside of the rim.
  surf += uGlow * pow(1.0 - z, 3.2) * 0.42;

  float edge = clamp((1.0 - d) * uR + 0.5, 0.0, 1.0);
  col = mix(col, surf, edge);
  return half4(half3(col), 1.0);
}
`;

/* ---------- light lines from you to your people ---------- */

/** Closer than this a line would only be a smudge. In metres. */
export const ARC_MIN_M = 400_000;
export const ARCS_MAX = 12;

/** One arc: both ends as unit vectors, the angle between them, and how high it flies over the ground. */
export type Arc = { a: [number, number, number]; b: [number, number, number]; angle: number; lift: number };

export function arcBetween(from: Spot, to: Spot): Arc {
  const a = unitOf(from);
  const b = unitOf(to);
  const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  return { a, b, angle, lift: Math.min(0.32, 0.05 + angle * 0.13) };
}

/** A point `t` (0..1) of the way along an arc: x, y, z where 1 is the ground. */
export function arcAt(arc: Arc, t: number, flat = false): [number, number, number] {
  'worklet';
  const s = Math.sin(arc.angle);
  const ka = s < 1e-5 ? 1 - t : Math.sin((1 - t) * arc.angle) / s;
  const kb = s < 1e-5 ? t : Math.sin(t * arc.angle) / s;
  const up = flat ? 1 : 1 + arc.lift * Math.sin(Math.PI * t);
  return [(arc.a[0] * ka + arc.b[0] * kb) * up, (arc.a[1] * ka + arc.b[1] * kb) * up, (arc.a[2] * ka + arc.b[2] * kb) * up];
}

/** That point on the drawn globe, from its middle, in px. `seen` is false behind the planet. */
export function projectAt(p: [number, number, number], lookLat: number, lookLng: number, r: number): { x: number; y: number; seen: boolean } {
  'worklet';
  const k = Math.PI / 180;
  const sl = Math.sin(lookLat * k), cl = Math.cos(lookLat * k), sg = Math.sin(lookLng * k), cg = Math.cos(lookLng * k);
  const x = p[0] * cg - p[2] * sg;
  const fwd = p[0] * sg + p[2] * cg;
  const y = p[1] * cl - fwd * sl;
  const z = p[1] * sl + fwd * cl;
  return { x: x * r, y: -y * r, seen: z > 0 || x * x + y * y > 1 };
}

/** The arcs as map lines on the ground, for the street map and the web globe. */
export function arcLines(arcs: readonly Arc[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: arcs.map((arc) => {
      let last: number | null = null;
      const coordinates = Array.from({ length: 41 }, (_, i) => {
        const [x, y, z] = arcAt(arc, i / 40, true);
        const lng = Math.atan2(x, z) / RAD;
        // Past the date line the numbers keep going, so the line does not jump back round the world.
        last = last === null ? lng : last + lngDelta(last, lng);
        return [last, Math.asin(Math.max(-1, Math.min(1, y))) / RAD];
      });
      return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } };
    }),
  };
}
