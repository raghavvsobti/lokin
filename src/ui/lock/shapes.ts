/**
 * The geometry of the Awakening lock cover, as plain path strings. Pure numbers: the Skia scene on
 * the phone and the still picture on the web both draw from here.
 */

/** The seated figure's box. The halo turns about `CROWN`, the light starts at `HEART`. */
export const SAGE = { w: 400, h: 452 };
export const CROWN = { x: 200, y: 96 };
export const HEART = { x: 200, y: 236 };
/** The elbow the right forearm turns about, and where its fingers meet the ground. */
export const SAGE_ELBOW = { x: 98, y: 298 };
export const SAGE_TOUCH = { x: 80, y: 410 };
/** How far the earth-touching forearm is turned back to lie along the lap, in degrees. */
export const SAGE_TURN = -70;

const NUM = /-?\d+(\.\d+)?/g;
const f1 = (n: number) => String(Math.round(n * 10) / 10);

/** The same shape on the other side of the body. Paths here use absolute M, C, Q and L only. */
export const flip = (d: string) => { let x = true; return d.replace(NUM, (n) => { const v = x ? f1(400 - Number(n)) : n; x = !x; return v; }); };

/** A shape drawn about (0, 0), turned, sized and moved into place. Absolute M, C, Q, L and Z only. */
export function place(d: string, o: { x: number; y: number; deg?: number; s?: number }): string {
  const a = ((o.deg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(a) * (o.s ?? 1);
  const sin = Math.sin(a) * (o.s ?? 1);
  let px = 0;
  let isX = true;
  return d.replace(NUM, (n) => {
    if (isX) { px = Number(n); isX = false; return '\u0000'; }
    isX = true;
    const y = Number(n);
    return `${f1(px * cos - y * sin + o.x)} ${f1(px * sin + y * cos + o.y)}`;
  }).replace(/\u0000[\s,]*/g, '');
}

/** An open path of M, C and L walked from its end back to its start, without the opening M. */
export function reverse(d: string): string {
  const segs: { k: string; pts: number[][] }[] = [];
  for (const m of d.matchAll(/([MCL])([^MCL]*)/g)) {
    const nums = (m[2]!.match(NUM) ?? []).map(Number);
    const pts: number[][] = [];
    for (let i = 0; i < nums.length; i += 2) pts.push([nums[i]!, nums[i + 1]!]);
    segs.push({ k: m[1]!, pts });
  }
  let out = '';
  for (let i = segs.length - 1; i > 0; i--) {
    const s = segs[i]!;
    const before = segs[i - 1]!.pts[segs[i - 1]!.pts.length - 1]!;
    out += s.k === 'C' ? ` C${s.pts[1]![0]} ${s.pts[1]![1]} ${s.pts[0]![0]} ${s.pts[0]![1]} ${before[0]} ${before[1]}` : ` L${before[0]} ${before[1]}`;
  }
  return out;
}

// The right half of the outline, from the jewel on the crown down to the seat. The left is its mirror.
export const EDGE = 'M200 14 C206 16 210 20 211 26 C220 28 226 38 224 48 C236 52 242 66 240 84 C248 84 251 96 249 112 C248 126 244 136 238 136 C235 144 226 150 217 153 L219 164 C232 170 262 172 280 184 C296 192 304 210 306 236 C310 262 314 286 306 304 C330 304 364 318 378 344 C386 362 372 380 344 386 C300 394 240 396 200 396';
/** The whole outline as one closed shape. */
export const OUTLINE = `${EDGE}${reverse(flip(EDGE))} Z`;
// The gaps between the arms and the body: the halo shows through them. Both are wound against the
// outline, so a plain fill leaves them open.
const GAP = 'M270 232 C264 256 264 282 272 302 C284 298 292 282 292 262 C290 248 282 236 270 232';
export const GAPS = `${GAP} Z M130 232${reverse(flip(GAP))} Z`;
/** The outline with its gaps cut out. */
export const BODY = `${OUTLINE} ${GAPS}`;
/** The right forearm reaching down over the knee, fingers to the ground. */
export const FORE = 'M86 290 C78 316 73 350 73 380 C73 394 75 404 79 410 C84 414 90 410 91 402 C93 376 101 338 116 306 C118 292 96 282 86 290 Z';
export const FORE_LINES = 'M79 390 L79 406 M83 391 L83 408 M87 390 L87 405';

/** Fine line work: the hair line, the ears, the neck, the robe's folds, the soles. */
export const FINE = [
  'M162 86 C170 70 230 70 238 86', 'M177 49 C186 44 214 44 223 49', 'M158 98 C155 110 156 122 160 130', 'M242 98 C245 110 244 122 240 130', 'M186 160 C194 165 206 165 214 160',
  'M175 104 C182 97 192 98 197 105 C198 114 197 122 195 127 C198 130 202 130 205 127 C203 122 202 114 203 105 C208 98 218 97 225 104',
  'M276 196 C254 230 222 274 184 314', 'M286 222 C270 252 246 288 216 322', 'M292 252 C282 276 266 302 246 322', 'M134 178 C160 186 186 188 200 188',
  'M132 366 C148 358 166 358 178 364', 'M268 366 C252 358 234 358 222 364', 'M186 334 C191 327 197 326 200 328 C203 326 209 327 214 334',
].join(' ');
/** Stronger line work: the lowered lids, the smile, the robe's edge, the hands, the folded legs. */
export const BOLD = [
  'M176 112 C182 117 190 117 196 112', 'M204 112 C210 117 218 117 224 112', 'M190 137 C196 141 204 141 210 137',
  'M266 178 C240 212 200 262 152 304', 'M306 304 C284 322 256 332 232 336',
  'M164 340 C166 332 182 329 200 329 C218 329 234 332 236 340 C234 349 218 352 200 352 C182 352 166 349 164 340 Z',
  'M60 356 C110 376 160 380 200 366 C240 380 290 376 340 356',
].join(' ');
/** The right forearm along the lap: it leaves when the arm goes down to the earth. */
export const LAP = 'M94 304 C116 322 144 332 168 336';

function petals(n: number, base: number, spread: number, len: number, wid: number, fan: number): string {
  return Array.from({ length: n }, (_, i) => {
    const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const l = len * (1 - 0.1 * Math.abs(k));
    return place(`M0 0 C${f1(-wid)} ${f1(-l * 0.3)} ${f1(-wid * 0.6)} ${f1(-l * 0.74)} 0 ${f1(-l)} C${f1(wid * 0.6)} ${f1(-l * 0.74)} ${f1(wid)} ${f1(-l * 0.3)} 0 0 Z`, { x: 200 + k * spread, y: base, deg: k * fan });
  }).join(' ');
}
/** The lotus he sits on, in the figure's box: a row behind him and two in front. `base` is where each row stands. */
export const LOTUS = {
  back: { d: petals(9, 421, 111, 86, 20, 80), base: 421, tip: 335 },
  mid: { d: petals(8, 438, 97, 72, 21, 64), base: 438, tip: 366 },
  front: { d: petals(5, 443, 65, 60, 23, 40), base: 443, tip: 383 },
  /** The point the flower opens from. */
  root: { x: 200, y: 443 },
};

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

/** A fan of light about (0, 0): thin wedges, every other one wider. */
export function rays(r: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = i % 2 ? 0.035 : 0.07;
    d += `M0 0 L${f1(Math.cos(a - w) * r)} ${f1(Math.sin(a - w) * r)} L${f1(Math.cos(a + w) * r)} ${f1(Math.sin(a + w) * r)} Z `;
  }
  return d;
}

const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;

/** Stars over the top of the sky, in three sets that twinkle out of step. */
export function stars(W: number, H: number): [string, string, string] {
  const out: [string, string, string] = ['', '', ''];
  for (let i = 0; i < 54; i++) out[i % 3] += `${circle(rnd(i, 1) * W, rnd(i, 2) * H * 0.56, 0.5 + rnd(i, 3) * 1.1)} `;
  return out;
}

// A bodhi leaf: a heart with a long drip tip, hanging from its stalk at (0, 0).
const LEAF = 'M0 0 C-9 2 -13 12 -8 20 C-5 25 -2 27 0 36 C2 27 5 25 8 20 C13 12 9 2 0 0 Z';

/** The bodhi tree over him: trunk and boughs as one shape, the leaves as another, and the point its light spreads from. */
export function tree(W: number, cx: number, headY: number, groundY: number, size: number): { trunk: string; leaves: string; from: { x: number; y: number }; reach: number } {
  const top = headY - size * 0.86;
  const rx = Math.max(W * 0.62, size * 0.8);
  const ry = size * 0.5;
  const from = { x: cx, y: headY - size * 0.5 };
  let leaves = '';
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
    leaves += `${place(LEAF, { x, y, deg: (rnd(i, 3) - 0.5) * 50 + ((x - cx) / rx) * 22, s: 0.7 + rnd(i, 4) * 0.55 })} `;
    reach = Math.max(reach, Math.hypot(x - from.x, y + 20 - from.y));
    count++;
  }
  const fork = headY - size * 0.22;
  const t = size * 0.085;
  const s = size;
  const trunk = `M${f1(cx - t * 1.5)} ${f1(groundY)} C${f1(cx - t)} ${f1(groundY - s * 0.4)} ${f1(cx - t * 0.8)} ${f1(fork + s * 0.3)} ${f1(cx - t * 0.7)} ${f1(fork)} C${f1(cx - t * 1.6)} ${f1(fork - s * 0.2)} ${f1(cx - s * 0.5)} ${f1(fork - s * 0.3)} ${f1(cx - s * 0.78)} ${f1(fork - s * 0.34)} C${f1(cx - s * 0.46)} ${f1(fork - s * 0.42)} ${f1(cx - t * 1.2)} ${f1(fork - s * 0.36)} ${f1(cx - t * 0.2)} ${f1(fork - s * 0.16)} C${f1(cx - t * 0.3)} ${f1(fork - s * 0.36)} ${f1(cx - t * 0.6)} ${f1(fork - s * 0.5)} ${f1(cx - t * 1.6)} ${f1(fork - s * 0.62)} C${f1(cx)} ${f1(fork - s * 0.56)} ${f1(cx + t * 0.5)} ${f1(fork - s * 0.4)} ${f1(cx + t * 0.3)} ${f1(fork - s * 0.16)} C${f1(cx + t * 1.3)} ${f1(fork - s * 0.36)} ${f1(cx + s * 0.46)} ${f1(fork - s * 0.44)} ${f1(cx + s * 0.8)} ${f1(fork - s * 0.38)} C${f1(cx + s * 0.5)} ${f1(fork - s * 0.28)} ${f1(cx + t * 1.6)} ${f1(fork - s * 0.2)} ${f1(cx + t * 0.7)} ${f1(fork)} C${f1(cx + t * 0.8)} ${f1(fork + s * 0.3)} ${f1(cx + t)} ${f1(groundY - s * 0.4)} ${f1(cx + t * 1.5)} ${f1(groundY)} Z`;
  return { trunk, leaves, from, reach: reach + 30 };
}

/** Far hills, nearer hills and the rise he sits on, from `y0` down to the bottom of the screen. */
export function land(W: number, H: number, groundY: number, size: number): { far: string; mid: string; rise: string; crest: string } {
  const y0 = groundY - size * 0.3;
  const g = groundY - y0;
  const Y = (v: number) => f1(y0 + v);
  const far = `M0 ${Y(g * 0.5)} C${f1(W * 0.16)} ${Y(g * 0.05)} ${f1(W * 0.3)} ${Y(g * 0.5)} ${f1(W * 0.46)} ${Y(g * 0.3)} C${f1(W * 0.62)} ${Y(g * 0.1)} ${f1(W * 0.8)} ${Y(-g * 0.1)} ${W} ${Y(g * 0.42)} L${W} ${H} L0 ${H} Z`;
  const mid = `M0 ${Y(g * 0.92)} C${f1(W * 0.2)} ${Y(g * 0.55)} ${f1(W * 0.36)} ${Y(g * 0.9)} ${f1(W * 0.56)} ${Y(g * 0.74)} C${f1(W * 0.76)} ${Y(g * 0.58)} ${f1(W * 0.88)} ${Y(g * 0.56)} ${W} ${Y(g * 0.8)} L${W} ${H} L0 ${H} Z`;
  const crest = `M0 ${Y(g + 46)} C${f1(W * 0.16)} ${Y(g + 10)} ${f1(W * 0.3)} ${Y(g - 2)} ${f1(W * 0.5)} ${Y(g - 4)} C${f1(W * 0.7)} ${Y(g - 2)} ${f1(W * 0.84)} ${Y(g + 10)} ${W} ${Y(g + 46)}`;
  return { far, mid, rise: `${crest} L${W} ${H} L0 ${H} Z`, crest };
}

/** Rings lying flat on the ground about (0, 0): each an ellipse a fifth as tall as it is wide. */
export function ripples(r: number): string {
  return [1, 0.74, 0.5, 0.28].map((f) => { const rx = r * f, ry = r * f * 0.2; return `M${f1(rx)} 0 A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(-rx)} 0 A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(rx)} 0 Z`; }).join(' ');
}

/** A four-point star about (0, 0). */
export const glint = (r: number) => `M0 ${-r} L${f1(r * 0.12)} ${f1(-r * 0.12)} L${r} 0 L${f1(r * 0.12)} ${f1(r * 0.12)} L0 ${r} L${f1(-r * 0.12)} ${f1(r * 0.12)} L${-r} 0 L${f1(-r * 0.12)} ${f1(-r * 0.12)} Z`;
/** A fallen petal about (0, 0). */
export const PETAL = 'M0 -8 C6 -5 7 3 0 9 C-7 3 -6 -5 0 -8 Z';
