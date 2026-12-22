import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

/** The seated figure's box. The halo turns about `CROWN`, the light starts at `HEART`. */
export const SAGE = { w: 400, h: 452 };
export const CROWN = { x: 200, y: 96 };
export const HEART = { x: 200, y: 236 };
/** The elbow the right forearm turns about, and where its fingers meet the ground. */
export const SAGE_ELBOW = { x: 98, y: 298 };
export const SAGE_TOUCH = { x: 80, y: 410 };
/** How far the earth-touching forearm is turned back to lie along the lap, in degrees. */
export const SAGE_TURN = -70;

/** The same shape on the other side of the body. Paths here use absolute M, C and L only. */
const flip = (d: string) => { let x = true; return d.replace(/-?\d+(\.\d+)?/g, (n) => { const v = x ? String(400 - Number(n)) : n; x = !x; return v; }); };

// The right half of the outline, from the jewel on the crown down to the seat. The left is its mirror.
const EDGE = 'M200 14 C206 16 210 20 211 26 C220 28 226 38 224 48 C236 52 242 66 240 84 C248 84 251 96 249 112 C248 126 244 136 238 136 C235 144 226 150 217 153 L219 164 C232 170 262 172 280 184 C296 192 304 210 306 236 C310 262 314 286 306 304 C330 304 364 318 378 344 C386 362 372 380 344 386 C300 394 240 396 200 396';
const HALF = `${EDGE} L199 396 L199 14 Z`;
// The gap between the arm and the body: the halo shows through it.
const GAP = 'M270 232 C264 256 264 282 272 302 C284 298 292 282 292 262 C290 248 282 236 270 232 Z';
const FORE = 'M86 290 C78 316 73 350 73 380 C73 394 75 404 79 410 C84 414 90 410 91 402 C93 376 101 338 116 306 C118 292 96 282 86 290 Z';

const TONES = {
  night: { top: '#2a1f5c', mid: '#191241', low: '#0d0926', rim: '#ffcf6b', rimO: 0.85, line: '#ffcf6b', lineO: 0.5, glow: '#ffcf6b' },
  gold: { top: '#fff1bf', mid: '#ffd47c', low: '#ef9f36', rim: '#fffdf0', rimO: 1, line: '#8a4a08', lineO: 0.62, glow: '#ffffff' },
} as const;

/**
 * The figure in meditation as a lit silhouette: one clean outline with a gold edge, and the robe,
 * the hands and the quiet face drawn in fine line. The eyes stay closed. `reach` leaves the right
 * forearm off the lap, for the one that goes down to touch the earth.
 */
export function Sage({ size, tone, id, reach = false }: { size: number; tone: keyof typeof TONES; id: string; reach?: boolean }) {
  const t = TONES[tone];
  const line = { stroke: t.line, strokeOpacity: t.lineO, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={(size * SAGE.h) / SAGE.w} viewBox={`0 0 ${SAGE.w} ${SAGE.h}`}>
      <Defs>
        <LinearGradient id={`${id}-f`} x1="0" y1="14" x2="0" y2="396" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={t.top} /><Stop offset="0.5" stopColor={t.mid} /><Stop offset="1" stopColor={t.low} /></LinearGradient>
        <RadialGradient id={`${id}-h`} cx="200" cy="236" r="150" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={t.glow} stopOpacity={tone === 'gold' ? 0.6 : 0.16} /><Stop offset="1" stopColor={t.glow} stopOpacity="0" /></RadialGradient>
      </Defs>
      <Path d={`${HALF} ${GAP}`} fillRule="evenodd" fill={`url(#${id}-f)`} />
      <Path d={`${flip(HALF)} ${flip(GAP)}`} fillRule="evenodd" fill={`url(#${id}-f)`} />
      {/* A warmth at the heart, inside the outline. */}
      <Ellipse cx={200} cy={236} rx={66} ry={96} fill={`url(#${id}-h)`} />
      <G stroke={t.rim} strokeOpacity={t.rimO} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round">
        <Path d={EDGE} /><Path d={flip(EDGE)} /><Path d={GAP} /><Path d={flip(GAP)} />
      </G>

      {/* Hair line, the long ears, the folds of the neck. */}
      <Path d="M162 86 C170 70 230 70 238 86" {...line} strokeWidth={1.4} />
      <Path d="M177 49 C186 44 214 44 223 49" {...line} strokeWidth={1.2} />
      <Path d="M158 98 C155 110 156 122 160 130 M242 98 C245 110 244 122 240 130" {...line} strokeWidth={1.2} />
      <Path d="M186 160 C194 165 206 165 214 160" {...line} strokeWidth={1.2} />
      {/* The face: brows into the nose, lowered lids, a small smile, the mark between the brows. */}
      <Path d="M175 104 C182 97 192 98 197 105 C198 114 197 122 195 127 C198 130 202 130 205 127 C203 122 202 114 203 105 C208 98 218 97 225 104" {...line} strokeWidth={1.3} strokeOpacity={t.lineO * 0.9} />
      <Path d="M176 112 C182 117 190 117 196 112 M204 112 C210 117 218 117 224 112" {...line} strokeWidth={1.8} strokeOpacity={Math.min(1, t.lineO * 1.7)} />
      <Path d="M190 137 C196 141 204 141 210 137" {...line} strokeWidth={1.5} strokeOpacity={Math.min(1, t.lineO * 1.4)} />
      <Circle cx={200} cy={96} r={2.6} fill={t.rim} opacity={0.95} />

      {/* The robe over the left shoulder, and its folds. */}
      <Path d="M266 178 C240 212 200 262 152 304" {...line} strokeWidth={1.8} strokeOpacity={Math.min(1, t.lineO * 1.4)} />
      <Path d="M276 196 C254 230 222 274 184 314 M286 222 C270 252 246 288 216 322 M292 252 C282 276 266 302 246 322" {...line} strokeWidth={1.1} strokeOpacity={t.lineO * 0.7} />
      <Path d="M134 178 C160 186 186 188 200 188" {...line} strokeWidth={1.1} strokeOpacity={t.lineO * 0.6} />

      {/* Forearms to the lap, the hands one on the other with the thumbs touching, the folded legs. */}
      <Path d="M306 304 C284 322 256 332 232 336" {...line} strokeWidth={1.5} />
      {reach ? null : <Path d="M94 304 C116 322 144 332 168 336" {...line} strokeWidth={1.5} />}
      <Path d="M164 340 C166 332 182 329 200 329 C218 329 234 332 236 340 C234 349 218 352 200 352 C182 352 166 349 164 340 Z" {...line} strokeWidth={1.6} strokeOpacity={Math.min(1, t.lineO * 1.5)} />
      <Path d="M186 334 C191 327 197 326 200 328 C203 326 209 327 214 334" {...line} strokeWidth={1.4} />
      <Path d="M60 356 C110 376 160 380 200 366 C240 380 290 376 340 356" {...line} strokeWidth={1.4} />
      <Path d="M132 366 C148 358 166 358 178 364 M268 366 C252 358 234 358 222 364" {...line} strokeWidth={1.1} strokeOpacity={t.lineO * 0.7} />
    </Svg>
  );
}

/** The right forearm reaching down over the knee, fingers to the ground. Same box as the figure. */
export function SageArm({ size, id }: { size: number; id: string }) {
  const t = TONES.gold;
  return (
    <Svg width={size} height={(size * SAGE.h) / SAGE.w} viewBox={`0 0 ${SAGE.w} ${SAGE.h}`}>
      <Defs><LinearGradient id={`${id}-a`} x1="0" y1="286" x2="0" y2="412" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffd47c" /><Stop offset="1" stopColor={t.low} /></LinearGradient></Defs>
      <Path d={FORE} fill={`url(#${id}-a)`} stroke={t.rim} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M79 390 l0 16 M83 391 l0 17 M87 390 l0 15" stroke={t.line} strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />
    </Svg>
  );
}

function petals(n: number, cx: number, y: number, spread: number, len: number, wid: number, fan: number) {
  return Array.from({ length: n }, (_, i) => {
    const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const l = len * (1 - 0.1 * Math.abs(k));
    return { key: i, d: `M0 0 C ${-wid} ${-l * 0.3}, ${-wid * 0.6} ${-l * 0.74}, 0 ${-l} C ${wid * 0.6} ${-l * 0.74}, ${wid} ${-l * 0.3}, 0 0 Z`, t: `translate(${(cx + k * spread).toFixed(1)} ${y}) rotate(${(k * fan).toFixed(1)})`, k };
  });
}
const BACK = petals(9, 200, 70, 96, 74, 17, 80);
const MID = petals(8, 200, 76, 84, 62, 18, 64);
const FRONT = petals(5, 200, 80, 56, 52, 20, 40);

/** The lotus he sits on, in a 400 by 84 box: `back` goes behind the figure, `front` over its seat. */
export function Lotus({ size, row, id }: { size: number; row: 'back' | 'front'; id: string }) {
  return (
    <Svg width={size} height={(size * 84) / 400} viewBox="0 0 400 84">
      <Defs>
        <LinearGradient id={`${id}-b`} x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#8f2a55" /><Stop offset="1" stopColor="#e87fa2" /></LinearGradient>
        <LinearGradient id={`${id}-m`} x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#c44b78" /><Stop offset="1" stopColor="#ffb3c8" /></LinearGradient>
        <LinearGradient id={`${id}-t`} x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#ee7fa0" /><Stop offset="0.7" stopColor="#ffd9e4" /><Stop offset="1" stopColor="#fff4f7" /></LinearGradient>
      </Defs>
      {row === 'back'
        ? BACK.map((p) => <Path key={p.key} d={p.d} transform={p.t} fill={`url(#${id}-b)`} stroke="#ffd0dc" strokeOpacity={0.55} strokeWidth={1} />)
        : (
          <>
            {MID.map((p) => <Path key={`m${p.key}`} d={p.d} transform={p.t} fill={`url(#${id}-m)`} stroke="#ffe3ec" strokeOpacity={0.7} strokeWidth={1} />)}
            {FRONT.map((p) => <Path key={`f${p.key}`} d={p.d} transform={p.t} fill={`url(#${id}-t)`} stroke="#ffffff" strokeOpacity={0.8} strokeWidth={1} />)}
            {FRONT.map((p) => <Path key={`v${p.key}`} d="M0 -8 L0 -40" transform={p.t} stroke="#d9608a" strokeOpacity={0.35} strokeWidth={0.9} />)}
          </>
        )}
    </Svg>
  );
}

/** One ring of the halo's mandala: fine gold line work that reads at any size. */
export function Mandala({ size, ring }: { size: number; ring: 0 | 1 | 2 | 3 }) {
  const c = size / 2;
  const r = c * 0.95;
  const n = [12, 24, 32, 48][ring];
  const depth = [0.44, 0.26, 0.2, 0.14][ring];
  const leaf = (a: number, key: number) => {
    const len = r * depth;
    const base = r - len;
    const x = c + Math.cos(a) * base, y = c + Math.sin(a) * base;
    const tx = c + Math.cos(a) * r, ty = c + Math.sin(a) * r;
    const nx = -Math.sin(a) * len * 0.34, ny = Math.cos(a) * len * 0.34;
    const mx = (x + tx) / 2, my = (y + ty) / 2;
    return <Path key={key} d={`M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${(mx - nx).toFixed(1)} ${(my - ny).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)} Z`} fill={ring === 0 ? '#ffdf9a' : 'none'} fillOpacity={0.08} stroke="#ffdf9a" strokeWidth={ring === 3 ? 0.8 : 1} strokeOpacity={0.75} />;
  };
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={r} fill="none" stroke="#ffdf9a" strokeWidth={1.1} opacity={0.6} />
      <Circle cx={c} cy={c} r={r * (1 - depth)} fill="none" stroke="#ffdf9a" strokeWidth={0.8} opacity={0.45} />
      {ring >= 2 ? <Circle cx={c} cy={c} r={r * (1 - depth) - 5} fill="none" stroke="#ffdf9a" strokeWidth={0.6} opacity={0.3} strokeDasharray="2 6" /> : null}
      {Array.from({ length: n }, (_, k) => leaf((k / n) * Math.PI * 2, k))}
      {ring % 2 ? Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * Math.PI * 2; return <Circle key={`d${k}`} cx={c + Math.cos(a) * r * (1 - depth * 0.5)} cy={c + Math.sin(a) * r * (1 - depth * 0.5)} r={ring === 3 ? 1.3 : 1.7} fill="#ffe7b0" opacity={0.85} />; }) : null}
    </Svg>
  );
}
