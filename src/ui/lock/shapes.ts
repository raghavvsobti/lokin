/**
 * The geometry of the Awakening lock cover's scene, as plain path strings: the halo, the light,
 * the sky, the tree, the land. The figure and his throne are in `figure`. Pure numbers: the Skia
 * scene on the phone and the still picture on the web both draw from here.
 */
import { place } from './figure';

export * from './figure';

const f1 = (n: number) => String(Math.round(n * 10) / 10);
const circle = (cx: number, cy: number, r: number) => `M${f1(cx + r)} ${f1(cy)} A${f1(r)} ${f1(r)} 0 1 1 ${f1(cx - r)} ${f1(cy)} A${f1(r)} ${f1(r)} 0 1 1 ${f1(cx + r)} ${f1(cy)} Z`;

/** One ring of the mandala about (0, 0): its petals first, then its two bands, and its beads apart. */
export function mandala(r: number, n: number, depth: number, beads: boolean): { line: string; beads: string } {
  let line = '';
  const len = r * depth;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const x = Math.cos(a) * (r - len), y = Math.sin(a) * (r - len);
    const tx = Math.cos(a) * r, ty = Math.sin(a) * r;
    const nx = -Math.sin(a) * len * 0.34, ny = Math.cos(a) * len * 0.34;
    const mx = (x + tx) / 2, my = (y + ty) / 2;
    line += `M${f1(x)} ${f1(y)} Q${f1(mx + nx)} ${f1(my + ny)} ${f1(tx)} ${f1(ty)} Q${f1(mx - nx)} ${f1(my - ny)} ${f1(x)} ${f1(y)} Z `;
  }
  line += `${circle(0, 0, r * (1 - depth))} ${circle(0, 0, r)}`;
  let dots = '';
  if (beads) for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * Math.PI * 2; dots += `${circle(Math.cos(a) * r * (1 - depth * 0.5), Math.sin(a) * r * (1 - depth * 0.5), 1.6)} `; }
  return { line, beads: dots };
}

// A tongue of flame standing on (0, 0), leaning a little to one side.
const TONGUE = 'M-5 0 C-7 -6 -2 -9 -1 -17 C3 -11 7 -7 5 0 Z';

/** A fringe of flames about (0, 0): `n` tongues standing on a circle of radius `r`, each `len` long. The edge of an aureole. */
export function flames(r: number, n: number, len: number): string {
  let d = '';
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    d += `${place(TONGUE, { x: Math.cos(a) * r, y: Math.sin(a) * r, deg: (a * 180) / Math.PI + 90, s: (len / 17) * (k % 2 ? 0.72 : 1) })} `;
  }
  return d;
}

/** A string of pearls about (0, 0): `n` beads of radius `bead` on a circle of radius `r`. */
export function pearls(r: number, n: number, bead: number): string {
  let d = '';
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; d += `${circle(Math.cos(a) * r, Math.sin(a) * r, bead)} `; }
  return d;
}

/** A plain ring about (0, 0). */
export const ringOf = (r: number) => circle(0, 0, r);

const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;

/**
 * A glory about (0, 0): `n` fine rays, no two alike. Each is a sliver that starts a little way out
 * from the middle, so the head is never crossed, and they differ in width and in spacing the way
 * light through leaves does. All reach `r`, where the paint has faded to nothing, so no ray ends
 * in an edge. `seed` gives a second, different fan to turn against the first.
 */
export function rays(r: number, n: number, seed = 0): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((i + (rnd(i, 31 + seed) - 0.5) * 0.5) / n) * Math.PI * 2;
    const w = 0.008 + rnd(i, 32 + seed) * 0.03;
    const far = r;
    const near = r * 0.16;
    d += `M${f1(Math.cos(a) * near)} ${f1(Math.sin(a) * near)} L${f1(Math.cos(a - w) * far)} ${f1(Math.sin(a - w) * far)} L${f1(Math.cos(a + w) * far)} ${f1(Math.sin(a + w) * far)} Z `;
  }
  return d;
}

/** Stars over the top of the sky, in three sets that twinkle out of step. */
export function stars(W: number, H: number): [string, string, string] {
  const out: [string, string, string] = ['', '', ''];
  for (let i = 0; i < 60; i++) out[i % 3] += `${circle(rnd(i, 1) * W, rnd(i, 2) * H * 0.56, 0.45 + rnd(i, 3) * 1.1)} `;
  // A few of the brightest have points.
  for (let i = 0; i < 6; i++) out[i % 3] += `${place(glint(3.5 + rnd(i, 8) * 2.5), { x: (0.08 + rnd(i, 6) * 0.84) * W, y: (0.04 + rnd(i, 7) * 0.4) * H })} `;
  return out;
}

// A bodhi leaf: a heart with a long drip tip, hanging from its stalk at (0, 0).
export const LEAF = 'M0 0 C-9 2 -13 12 -8 20 C-5 25 -2 27 0 36 C2 27 5 25 8 20 C13 12 9 2 0 0 Z';

/** The bodhi tree over him: trunk and boughs as one shape, the leaves as another, and the point its light spreads from. */
export function tree(W: number, cx: number, headY: number, groundY: number, size: number): { trunk: string; leaves: string; stems: string; ribs: string; from: { x: number; y: number }; reach: number } {
  const top = headY - size * 0.86;
  const rx = Math.max(W * 0.62, size * 0.8);
  const ry = size * 0.5;
  const from = { x: cx, y: headY - size * 0.5 };
  let leaves = '';
  let stems = '';
  let ribs = '';
  let reach = 0;
  let count = 0;
  for (let i = 0; i < 170 && count < 70; i++) {
    const a = Math.PI * (1.04 + 0.92 * rnd(i, 1));
    const d = 0.3 + 0.7 * Math.sqrt(rnd(i, 2));
    const x = cx + Math.cos(a) * rx * d;
    const y = top + ry + Math.sin(a) * ry * d * 0.95 + rnd(i, 5) * size * 0.16;
    // Keep the face and the halo clear.
    if (Math.hypot(x - cx, (y - (top + ry + size * 0.12)) * 1.1) < size * 0.3) continue;
    if (x < -20 || x > W + 20) continue;
    const at = { x, y, deg: (rnd(i, 3) - 0.5) * 50 + ((x - cx) / rx) * 22, s: 0.7 + rnd(i, 4) * 0.55 };
    leaves += `${place(LEAF, at)} `;
    // Each leaf hangs from a fine twig, and has a rib and two veins.
    stems += `${place('M0 0 C1 -6 -2 -12 2 -20', at)} `;
    ribs += `${place('M0 4 L0 31 M0 10 L-5 15 M0 10 L5 15 M0 17 L-4 21 M0 17 L4 21', at)} `;
    reach = Math.max(reach, Math.hypot(x - from.x, y + 20 - from.y));
    count++;
  }
  const fork = headY - size * 0.22;
  const t = size * 0.085;
  const s = size;
  const trunk = `M${f1(cx - t * 1.5)} ${f1(groundY)} C${f1(cx - t)} ${f1(groundY - s * 0.4)} ${f1(cx - t * 0.8)} ${f1(fork + s * 0.3)} ${f1(cx - t * 0.7)} ${f1(fork)} C${f1(cx - t * 1.6)} ${f1(fork - s * 0.2)} ${f1(cx - s * 0.5)} ${f1(fork - s * 0.3)} ${f1(cx - s * 0.78)} ${f1(fork - s * 0.34)} C${f1(cx - s * 0.46)} ${f1(fork - s * 0.42)} ${f1(cx - t * 1.2)} ${f1(fork - s * 0.36)} ${f1(cx - t * 0.2)} ${f1(fork - s * 0.16)} C${f1(cx - t * 0.3)} ${f1(fork - s * 0.36)} ${f1(cx - t * 0.6)} ${f1(fork - s * 0.5)} ${f1(cx - t * 1.6)} ${f1(fork - s * 0.62)} C${f1(cx)} ${f1(fork - s * 0.56)} ${f1(cx + t * 0.5)} ${f1(fork - s * 0.4)} ${f1(cx + t * 0.3)} ${f1(fork - s * 0.16)} C${f1(cx + t * 1.3)} ${f1(fork - s * 0.36)} ${f1(cx + s * 0.46)} ${f1(fork - s * 0.44)} ${f1(cx + s * 0.8)} ${f1(fork - s * 0.38)} C${f1(cx + s * 0.5)} ${f1(fork - s * 0.28)} ${f1(cx + t * 1.6)} ${f1(fork - s * 0.2)} ${f1(cx + t * 0.7)} ${f1(fork)} C${f1(cx + t * 0.8)} ${f1(fork + s * 0.3)} ${f1(cx + t)} ${f1(groundY - s * 0.4)} ${f1(cx + t * 1.5)} ${f1(groundY)} Z`;
  return { trunk, leaves, stems, ribs, from, reach: reach + 30 };
}

/** Far hills, nearer hills and the rise he sits on, from `y0` down to the bottom of the screen. */
export function land(W: number, H: number, groundY: number, size: number): { far: string; mid: string; rise: string; crest: string; sky: string; grass: string; buds: string } {
  const y0 = groundY - size * 0.3;
  const g = groundY - y0;
  const Y = (v: number) => f1(y0 + v);
  const far = `M0 ${Y(g * 0.5)} C${f1(W * 0.16)} ${Y(g * 0.05)} ${f1(W * 0.3)} ${Y(g * 0.5)} ${f1(W * 0.46)} ${Y(g * 0.3)} C${f1(W * 0.62)} ${Y(g * 0.1)} ${f1(W * 0.8)} ${Y(-g * 0.1)} ${W} ${Y(g * 0.42)} L${W} ${H} L0 ${H} Z`;
  const mid = `M0 ${Y(g * 0.92)} C${f1(W * 0.2)} ${Y(g * 0.55)} ${f1(W * 0.36)} ${Y(g * 0.9)} ${f1(W * 0.56)} ${Y(g * 0.74)} C${f1(W * 0.76)} ${Y(g * 0.58)} ${f1(W * 0.88)} ${Y(g * 0.56)} ${W} ${Y(g * 0.8)} L${W} ${H} L0 ${H} Z`;
  const crest = `M0 ${Y(g + 46)} C${f1(W * 0.16)} ${Y(g + 10)} ${f1(W * 0.3)} ${Y(g - 2)} ${f1(W * 0.5)} ${Y(g - 4)} C${f1(W * 0.7)} ${Y(g - 2)} ${f1(W * 0.84)} ${Y(g + 10)} ${W} ${Y(g + 46)}`;
  // Grass and a few small flowers along the crest, clear of the lotus.
  const bez = (t: number, p: number[]) => { const u = 1 - t; return u * u * u * p[0]! + 3 * u * u * t * p[1]! + 3 * u * t * t * p[2]! + t * t * t * p[3]!; };
  const at = (x01: number) => { const left = x01 < 0.5; const t = left ? x01 * 2 : (x01 - 0.5) * 2; const xs = left ? [0, 0.16, 0.3, 0.5] : [0.5, 0.7, 0.84, 1]; const ys = left ? [g + 46, g + 10, g - 2, g - 4] : [g - 4, g - 2, g + 10, g + 46]; return { x: bez(t, xs) * W, y: y0 + bez(t, ys) }; };
  let grass = '';
  let buds = '';
  for (let i = 0; i < 26; i++) {
    const p = at(0.02 + rnd(i, 21) * 0.96);
    if (Math.abs(p.x - W / 2) < size * 0.52) continue;
    const h = 5 + rnd(i, 22) * 7;
    grass += `M${f1(p.x)} ${f1(p.y + 1)} Q${f1(p.x - 2)} ${f1(p.y - h * 0.6)} ${f1(p.x - 4)} ${f1(p.y - h)} M${f1(p.x)} ${f1(p.y + 1)} Q${f1(p.x + 0.5)} ${f1(p.y - h * 0.7)} ${f1(p.x + 1)} ${f1(p.y - h * 1.2)} M${f1(p.x)} ${f1(p.y + 1)} Q${f1(p.x + 3)} ${f1(p.y - h * 0.5)} ${f1(p.x + 5)} ${f1(p.y - h * 0.8)} `;
    if (i % 3 === 0) buds += `${circle(p.x + 1, p.y - h * 1.2 - 1.5, 1.8)} `;
  }
  // `sky` is everything above the crest: the wide rings of the halo are cut to it, so they set behind the rise.
  return { far, mid, rise: `${crest} L${W} ${H} L0 ${H} Z`, crest, sky: `${crest} L${W + 200} ${f1(y0 + g + 46)} L${W + 200} -400 L-200 -400 L-200 ${f1(y0 + g + 46)} Z`, grass, buds };
}

/** Rings lying flat on the ground about (0, 0): each an ellipse a fifth as tall as it is wide. */
export function ripples(r: number): string {
  return [1, 0.74, 0.5, 0.28].map((f) => { const rx = r * f, ry = r * f * 0.2; return `M${f1(rx)} 0 A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(-rx)} 0 A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(rx)} 0 Z`; }).join(' ');
}

/** A thin crescent moon about (0, 0). */
export const moon = (r: number) => `M${f1(r * 0.3)} ${f1(-r)} A${f1(r)} ${f1(r)} 0 1 0 ${f1(r * 0.3)} ${f1(r)} A${f1(r * 0.78)} ${f1(r * 0.78)} 0 1 1 ${f1(r * 0.3)} ${f1(-r)} Z`;

/** A four-point star about (0, 0). */
export function glint (r: number): string {
  return `M0 ${f1(-r)} L${f1(r * 0.12)} ${f1(-r * 0.12)} L${f1(r)} 0 L${f1(r * 0.12)} ${f1(r * 0.12)} L0 ${f1(r)} L${f1(-r * 0.12)} ${f1(r * 0.12)} L${f1(-r)} 0 L${f1(-r * 0.12)} ${f1(-r * 0.12)} Z`;
}
/** A fallen petal about (0, 0). */
export const PETAL = 'M0 -8 C6 -5 7 3 0 9 C-7 3 -6 -5 0 -8 Z';
