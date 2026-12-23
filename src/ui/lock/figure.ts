/**
 * The seated Buddha of the Awakening cover and his lotus throne, as plain path strings in a 400 by 478 box.
 *
 * Drawn after the statues themselves, not after a cartoon of one:
 * - The pose is the earth-touching one (bhumisparsha), the moment of the awakening: his right hand
 *   hangs over the shin and the fingers reach the seat, his left rests open in the lap.
 * - The marks every statue carries: the dome on the crown (ushnisha) with its jewel, rows of
 *   snail-shell curls, the dot between the brows (urna), long ear lobes, three lines on the neck.
 * - Brows that run into the nose in one line, heavy closed lids, a small smile (Gupta, Sarnath).
 * - Broad shoulders, a narrow waist, the robe off the right shoulder with its folded sash
 *   ending in a notch above the navel (Sukhothai).
 * - Legs crossed with the right sole turned up, a wheel on the sole and on the open palm.
 *
 * His right is the viewer's left. Pure numbers: Skia on the phone and the still on the web draw from here.
 */

/** The figure's box. The halo turns about `CROWN`, the light starts at `HEART`. */
export const SAGE = { w: 400, h: 478 };
export const CROWN = { x: 200, y: 96 };
export const HEART = { x: 200, y: 236 };
/** The dot between the brows. */
export const URNA = { x: 200, y: 90, r: 2.4 };
/** Where the fingers of the right hand meet the seat. */
export const TOUCH = { x: 81, y: 390 };
/** The jewel on the crown, where the flame stands once he wakes. */
export const JEWEL = { x: 200, y: 33 };

const NUM = /-?\d+(\.\d+)?/g;
const f1 = (n: number) => String(Math.round(n * 10) / 10);

/** The same shape on the other side of the body. Absolute M, C, Q and L only. */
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

const circle = (cx: number, cy: number, r: number) => `M${f1(cx + r)} ${f1(cy)} A${f1(r)} ${f1(r)} 0 1 1 ${f1(cx - r)} ${f1(cy)} A${f1(r)} ${f1(r)} 0 1 1 ${f1(cx + r)} ${f1(cy)} Z`;

// The head is the same on both sides: the right half from the crown down to the side of the neck.
// Dome, skull, the ear with its long lobe, the jaw.
export const HEAD = 'M200 36 C210 36 219 42 220 53 C232 56 240 67 241 81 C242 88 241 93 240 97 C246 96 250 103 250 114 C250 127 249 138 246 146 C244 150 240 148 239 143 C238 138 237 135 235 132 C231 138 226 142 221 146 L221 152';
// His left side, the viewer's right: the robed shoulder and arm, the thigh, the knee, the seat.
const LEFT = 'C222 158 238 161 254 164 C274 167 294 174 301 192 C307 208 309 230 307 250 C306 266 302 278 296 286 C316 292 348 312 366 338 C378 352 378 368 362 376 C330 390 262 396 200 396';
// His right side, the viewer's left, walked up from the seat: the fingertips on the seat, the shin,
// the knee, the thigh, then the bare arm up to the shoulder.
const RIGHT = 'C160 396 122 394 99 390 C92 394 72 394 65 388 C56 386 46 382 40 378 C24 372 20 354 32 342 C44 326 60 314 74 307 C78 294 82 280 84 268 C86 244 89 214 99 192 C106 174 126 167 146 164 C162 161 178 158 179 152';
/** The whole outline as one closed shape, walked the way the clock runs. */
export const OUTLINE = `${HEAD} ${LEFT} ${RIGHT}${reverse(flip(HEAD))} Z`;
// The gaps between the arms and the body: the halo shows through them. Both are walked against
// the clock, so a plain fill leaves them open.
const GAP_L = 'M270 222 C264 236 256 252 254 270 C253 280 256 290 262 299 C270 294 280 288 288 282 C290 276 292 268 291 256 C290 242 280 230 270 222 Z';
const GAP_R = 'M129 222 C122 234 114 250 110 268 C106 284 108 298 118 307 C126 306 134 304 140 300 C146 290 147 280 146 270 C144 252 136 236 129 222 Z';
export const GAPS = `${GAP_L} ${GAP_R}`;
/** The outline with its gaps cut out. */
export const BODY = `${OUTLINE} ${GAPS}`;

/** The hair as its own shape: the skull and the dome above the hairline. Awake, it is a shade deeper than the skin. */
export const HAIR = 'M200 36 C210 36 219 42 220 53 C232 56 240 67 241 81 L237 89 C234 75 218 68 200 70 C182 68 166 75 163 89 L159 81 C160 67 168 56 180 53 C181 42 190 36 200 36 Z';

/** The flame of wisdom on the crown, about its root at (0, 0). It stands only once he wakes. */
export const FLAME = 'M0 0 C-7 -2 -9 -10 -6 -17 C-4 -22 -1 -25 0 -33 C1 -25 4 -22 6 -17 C9 -10 7 -2 0 0 Z';
/** The flame's inner tongue. */
export const FLAME_CORE = 'M0 -2 C-3.5 -4 -4 -9 -2.5 -13 C-1.5 -16 -0.5 -18 0 -22 C0.5 -18 1.5 -16 2.5 -13 C4 -9 3.5 -4 0 -2 Z';

/** Stronger line work: the face, the robe's edge and sash, the hands, the legs. */
export const BOLD = [
  // The face inside the hair and ears.
  'M163 89 C161 105 163 119 170 129 C178 139 190 144 200 144 C210 144 222 139 230 129 C237 119 239 105 237 89',
  // Brows that run into the nose as one line.
  'M170 97 C178 88 191 89 196.5 97 C197.5 107 197 116 195 122 C197.5 125.5 202.5 125.5 205 122 C203 116 202.5 107 203.5 97 C209 89 222 88 230 97',
  // Closed lids, lifted a little at the outer ends.
  'M172 106 C179 112 190 112 196 107', 'M204 107 C210 112 221 112 228 106',
  // The smile.
  'M188 133 C193 136.5 207 136.5 212 133',
  // The robe's edge, from his left shoulder across the chest and under the right arm.
  'M238 160 C216 186 174 214 127 233',
  // The sash folded over his left shoulder, ending in a notch above the navel.
  'M251 164 C244 202 231 250 216 290 L222 284 L229 293 C244 254 259 206 268 168',
  // The left hand open in the lap, fingers to the viewer's left.
  'M244 313 C228 309 206 309 190 312 C175 314 161 318 155 323 C160 331 176 334 192 334 C210 335 230 331 244 326',
  // The right arm where it crosses the thigh, and the hand over the shin.
  'M118 307 C108 312 100 322 97 334 C100 348 100 366 99 390', 'M74 307 C70 318 67 328 66 338 C63 354 63 374 65 388',
  // The right shin lying on top, from the knee to the ankle.
  'M97 344 C126 337 150 336 158 337', 'M40 378 C80 372 150 374 236 362',
  // The upturned right sole on the left thigh.
  'M236 362 C236 350 246 342 262 338 C276 335 292 335 300 338 C306 344 304 352 296 356 C280 362 256 364 236 362 Z',
  // The left shin underneath, and the knee on the viewer's right.
  'M306 356 C326 352 346 346 362 336',
].join(' ');

/** Fine line work: hairline, ears, neck, collarbone, folds of the robe, fingers. */
export const FINE = [
  // Hairline.
  'M163 89 C166 75 182 68 200 70 C218 68 234 75 237 89',
  // Lid creases above the closed eyes.
  'M174 102 C181 98 190 99 196 103', 'M204 103 C210 99 219 98 226 102',
  // Upper lip, lower lip, chin.
  'M191 131 C195 129.5 198 130 200 131.5 C202 130 205 129.5 209 131', 'M194 139 C198 141 202 141 206 139', 'M194 146.5 C198 148 202 148 206 146.5',
  // Ears: the fold inside, and the long slit of the lobe.
  'M242 101 C247 106 247 117 243 125', 'M158 101 C153 106 153 117 157 125', 'M244.5 129 L244.5 142', 'M155.5 129 L155.5 142',
  // Three lines on the neck.
  'M185 150 C194 153.5 206 153.5 215 150', 'M183 156 C194 160 206 160 217 156', 'M188 162 C196 164.5 204 164.5 212 162',
  // Collarbone and chest on the bare side.
  'M146 176 C160 181 176 182 190 178', 'M132 214 C144 222 160 224 172 220',
  // A second line along the robe's edge: its hem.
  'M246 165 C224 192 180 221 130 241',
  // Folds falling from the left shoulder across the body.
  'M264 196 C244 230 208 262 150 290', 'M258 240 C244 262 222 284 180 302', 'M150 300 C176 308 216 310 250 304',
  // Folds on the robed arm, and its cuff at the wrist.
  'M290 198 C284 212 282 228 284 246', 'M301 216 C296 232 294 250 296 268', 'M296 287 C282 298 264 308 248 313', 'M262 299 C256 303 251 307 247 311', 'M247 311 C243 316 243 323 246 328',
  // The sash's fold line.
  'M260 168 C252 206 238 252 223 288',
  // Fingers of the open hand, and the thumb across the palm.
  'M160 320 C172 318 184 318 194 319', 'M157 324.5 C171 323.5 184 323.5 196 324.5', 'M161 329 C174 329 186 329 196 329.5', 'M208 311 C202 316 193 317.5 184 315.5',
  // Fingers of the right hand, and its thumb.
  'M73 352 C72 364 72 378 73 390', 'M81 353 C81 366 81 380 81.5 392', 'M89 352 C90 364 90 378 90.5 391', 'M97 338 C103 344 104 354 100 362',
  // The robe over the knees, and the wrist of the right arm.
  'M36 352 C44 344 56 340 66 340', 'M44 364 C52 358 60 356 66 356', 'M330 330 C342 338 352 348 358 360', 'M318 344 C330 350 340 358 346 368', 'M68 334 C76 337 88 337 96 334',
  // The robe's hem at the right ankle.
  'M232 344 C236 350 237 356 235 362',
  // The crease of the bare elbow, and the line of the upper arm.
  'M90 264 C95 268 102 268 107 265', 'M104 206 C100 222 98 240 98 256',
  // The robe falling in soft folds over the lap and between the knees.
  'M112 356 C140 364 180 366 224 360', 'M70 382 C110 388 160 390 210 388', 'M250 380 C290 378 322 372 346 362', 'M286 306 C306 312 326 322 342 336',
].join(' ');

/** `n` points along one cubic curve, ends left out. */
function along(p: readonly number[], n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / (n + 1);
    const u = 1 - t;
    return [u * u * u * p[0]! + 3 * u * u * t * p[2]! + 3 * u * t * t * p[4]! + t * t * t * p[6]!, u * u * u * p[1]! + 3 * u * u * t * p[3]! + 3 * u * t * t * p[5]! + t * t * t * p[7]!];
  });
}

// Snail-shell curls: staggered rows over the skull and the dome, kept inside the hair.
const CURLS = (() => {
  const out: string[] = [];
  const inside = (x: number, y: number) => {
    const skull = ((x - 200) / 39) ** 2 + ((y - 84) / 30) ** 2 < 1 && y < 84 - Math.max(0, 15 - ((x - 200) / 37) ** 2 * 15) + 3;
    const dome = ((x - 200) / 19) ** 2 + ((y - 54) / 17) ** 2 < 1;
    return skull || dome;
  };
  let row = 0;
  for (let y = 40; y <= 82; y += 6.6, row++) for (let x = 160 + (row % 2 ? 3.6 : 0); x <= 240; x += 7.2) if (inside(x, y)) out.push(circle(x, y, 3));
  return out.join(' ');
})();

/** The smallest marks: curls, lashes, toes, the wheels on the palm and the sole, pleats of the robe. */
export const TINY = [
  CURLS,
  // The jewel on the crown.
  circle(200, 33, 3.4),
  // Toes of the upturned foot.
  'M300 338 C304 337 306 340 304 343', 'M302 343 C306 343 307 346 305 348.5', 'M301 348.5 C304 349 305 352 302 354', 'M298 353.5 C300 355 300 357 297 358',
  // The wheel on the sole and on the palm: a ring, a hub, eight spokes.
  circle(266, 349, 6), circle(266, 349, 1.6), 'M260 349 L272 349 M266 343 L266 355 M261.8 344.8 L270.2 353.2 M270.2 344.8 L261.8 353.2',
  circle(214, 322, 5), circle(214, 322, 1.4), 'M209 322 L219 322 M214 317 L214 327',
  // Knuckles of the right hand.
  'M70 350 C76 347 90 347 96 350',
  // Pleats of the robe fanned out on the seat between the knees.
  'M168 392 C176 380 190 376 200 376 C210 376 224 380 232 392', 'M184 392 L190 379', 'M200 393 L200 376', 'M216 392 L210 379',
  // Nostrils and the dip under the nose.
  'M196 124 C198 126 202 126 204 124',
  // A row of seed pearls sewn along the robe's hem, between its two lines, and down the sash.
  ...along([242, 162.5, 220, 189, 177, 217.5, 128.5, 237], 20).map(([x, y]) => circle(x, y, 0.9)),
  ...along([255.5, 166, 248, 204, 234.5, 251, 219.5, 289], 14).map(([x, y]) => circle(x, y, 0.8)),
  // Nails of the hand on the seat.
  'M67.5 384 C68.5 386.5 71 386.5 72 384', 'M75 386 C76 388.5 79 388.5 80 386', 'M83 386 C84 388.5 87 388.5 88 386', 'M91.5 384 C92.5 386.5 95.5 386.5 96.5 384',
  // The corners of the smile.
  'M187 132.5 C186.5 131.5 186.5 130.5 187.5 130', 'M213 132.5 C213.5 131.5 213.5 130.5 212.5 130',
].join(' ');

/** Where the gold catches the light once he wakes: soft round lights on the brow, cheeks, shoulders, chest, hands and knees. */
export const SHEEN: readonly { x: number; y: number; r: number; a: number }[] = [
  { x: 200, y: 80, r: 22, a: 0.42 }, { x: 180, y: 118, r: 10, a: 0.34 }, { x: 220, y: 118, r: 10, a: 0.34 }, { x: 200, y: 112, r: 6, a: 0.45 }, { x: 200, y: 47, r: 12, a: 0.4 },
  { x: 124, y: 186, r: 28, a: 0.42 }, { x: 276, y: 186, r: 26, a: 0.34 }, { x: 166, y: 204, r: 30, a: 0.3 }, { x: 92, y: 250, r: 15, a: 0.32 },
  { x: 56, y: 350, r: 24, a: 0.4 }, { x: 344, y: 346, r: 26, a: 0.36 }, { x: 200, y: 320, r: 28, a: 0.26 }, { x: 270, y: 346, r: 15, a: 0.34 }, { x: 81, y: 366, r: 13, a: 0.34 },
];
/** Where the polished gold throws a glint once he wakes: shoulder, dome, knee, palm. */
export const GLINTS: readonly { x: number; y: number; s: number; p: number }[] = [
  { x: 118, y: 181, s: 0.9, p: 0 }, { x: 213, y: 49, s: 0.6, p: 2.1 }, { x: 50, y: 346, s: 0.75, p: 4.2 }, { x: 342, y: 342, s: 0.7, p: 1.2 }, { x: 214, y: 322, s: 0.5, p: 3.3 },
];
/** Where the form turns away from the light: under the chin, inside the arms, the lap. Soft round shadows. */
export const SHADE: readonly { x: number; y: number; r: number; a: number }[] = [
  { x: 200, y: 156, r: 20, a: 0.32 }, { x: 142, y: 262, r: 26, a: 0.3 }, { x: 258, y: 262, r: 26, a: 0.3 }, { x: 200, y: 300, r: 60, a: 0.22 }, { x: 200, y: 392, r: 90, a: 0.3 }, { x: 110, y: 330, r: 22, a: 0.25 }, { x: 300, y: 300, r: 22, a: 0.25 },
];

function petals(n: number, base: number, spread: number, len: number, wid: number, fan: number, o: { vein?: boolean; down?: boolean; lift?: number } = {}): string {
  return Array.from({ length: n }, (_, i) => {
    const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const l = len * (1 - 0.1 * Math.abs(k));
    // The seat is round and seen from a little above: its rim is lowest in front and climbs to the sides.
    const at = { x: 200 + k * spread, y: base - (o.lift ?? 0) * k * k, deg: o.down ? 180 - k * fan : k * fan };
    // A petal's veins: one down the middle, one curving out to each side.
    if (o.vein) return place(`M0 ${f1(-l * 0.1)} L0 ${f1(-l * 0.78)} M0 ${f1(-l * 0.12)} C${f1(-wid * 0.3)} ${f1(-l * 0.3)} ${f1(-wid * 0.42)} ${f1(-l * 0.46)} ${f1(-wid * 0.34)} ${f1(-l * 0.62)} M0 ${f1(-l * 0.12)} C${f1(wid * 0.3)} ${f1(-l * 0.3)} ${f1(wid * 0.42)} ${f1(-l * 0.46)} ${f1(wid * 0.34)} ${f1(-l * 0.62)}`, at);
    // Broad shoulders and a small point: the petal of a carved lotus seat.
    const w = wid;
    return place(`M0 0 C${f1(-w * 0.9)} ${f1(-l * 0.04)} ${f1(-w * 1.12)} ${f1(-l * 0.34)} ${f1(-w * 0.96)} ${f1(-l * 0.56)} C${f1(-w * 0.8)} ${f1(-l * 0.79)} ${f1(-w * 0.24)} ${f1(-l * 0.86)} 0 ${f1(-l)} C${f1(w * 0.24)} ${f1(-l * 0.86)} ${f1(w * 0.8)} ${f1(-l * 0.79)} ${f1(w * 0.96)} ${f1(-l * 0.56)} C${f1(w * 1.12)} ${f1(-l * 0.34)} ${f1(w * 0.9)} ${f1(-l * 0.04)} 0 0 Z`, at);
  }).join(' ');
}
const ellipse = (cx: number, cy: number, rx: number, ry: number) => `M${f1(cx + rx)} ${f1(cy)} A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(cx - rx)} ${f1(cy)} A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(cx + rx)} ${f1(cy)} Z`;

/**
 * The lotus throne, in the figure's box: the double lotus of the bronzes. A row of petals stands
 * up around the seat, a string of pearls runs under it, and a row of petals turns down to the
 * ground. He sits on its flat top, so the crossed legs and the hand on the seat stay in view.
 */
export const LOTUS = {
  /** The flat top he sits on. */
  top: ellipse(200, 401, 184, 18),
  /** Petals standing up behind him: only their tips show past the knees. */
  back: { d: petals(9, 416, 178, 46, 17, 62, { lift: 8 }), base: 416, tip: 366 },
  /** The row standing up in front, and a second row looking out between its petals. */
  up2: { d: petals(10, 447, 152, 47, 18, 26, { lift: 10 }), base: 447, tip: 400 },
  up: { d: petals(11, 451, 168, 44, 18, 28, { lift: 11 }), base: 451, tip: 407 },
  /** The row turned down to the ground. */
  down: { d: petals(11, 456, 168, 21, 17, 28, { down: true, lift: 11 }), base: 456, tip: 477 },
  /** The string of pearls between the two rows. */
  pearls: Array.from({ length: 33 }, (_, i) => { const k = (i / 32) * 2 - 1; return circle(200 + k * 182, 454 - 12 * k * k, 2.3); }).join(' '),
  /** Stamens round the edge of the top, in front of him. */
  stamens: Array.from({ length: 35 }, (_, i) => { const a = Math.PI * (0.05 + (0.9 * i) / 34); return circle(200 + Math.cos(a) * 176, 401 + Math.sin(a) * 16, i % 2 ? 1.1 : 1.5); }).join(' '),
  /** The veins of the front row. */
  veins: petals(11, 451, 168, 44, 18, 28, { lift: 11, vein: true }),
  /** The point the flower opens from. */
  root: { x: 200, y: 454 },
};
