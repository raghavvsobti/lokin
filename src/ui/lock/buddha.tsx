import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

/** How the statue is lit. `hi` to `deep` run from the lit side to the shadow, `rim` is the edge light. */
export type Metal = { hi: string; mid: string; lo: string; deep: string; rim: string; line: string; robe: string; robeLo: string; from: 'top' | 'below' | 'behind' };

export const METALS = {
  gold: { hi: '#fff3c0', mid: '#e3ab3f', lo: '#9a5f18', deep: '#4a2a0a', rim: '#fff8dc', line: '#5e380c', robe: '#d99a2c', robeLo: '#7d4a10', from: 'top' },
  bronze: { hi: '#f6c77a', mid: '#8a6a4a', lo: '#3b2c44', deep: '#17112b', rim: '#cfd8ff', line: '#120d24', robe: '#74563f', robeLo: '#2a1f38', from: 'below' },
  dawn: { hi: '#b9785a', mid: '#5b3441', lo: '#2c1a2c', deep: '#170e1c', rim: '#ffe2a8', line: '#120a16', robe: '#4a2a38', robeLo: '#221424', from: 'behind' },
  // Before the awakening: cold, unlit stone.
  stone: { hi: '#8d8194', mid: '#4b4257', lo: '#241e30', deep: '#110d1a', rim: '#a9b0de', line: '#0c0914', robe: '#3c3448', robeLo: '#1b1626', from: 'top' },
  dusk: { hi: '#9a5d6e', mid: '#45294a', lo: '#21142f', deep: '#120b1d', rim: '#ffc48a', line: '#0e0818', robe: '#3a2242', robeLo: '#1a1028', from: 'behind' },
} as const satisfies Record<string, Metal>;

/** The statue's box. The point between the brows is at `URNA`. */
export const BOX = { w: 400, h: 484 };
export const URNA = { x: 200, y: 96 };
export const EYES = { y: 112 };


// Rows of hair curls, laid over the cap. Each is a small lit bead.
const CURLS: { x: number; y: number; r: number }[] = [];
for (let row = 0; row < 5; row++) {
  const y = 44 + row * 9.5;
  const half = [26, 36, 41, 43, 42][row]!;
  const n = [6, 8, 9, 10, 4][row]!;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = 200 - half + t * half * 2;
    // The last row only shows at the temples: the face covers the middle.
    if (row === 4 && i > 0 && i < n - 1) { CURLS.push({ x: i === 1 ? 163 : 237, y: y + 8, r: 4.2 }); continue; }
    CURLS.push({ x, y: y - Math.cos((t - 0.5) * Math.PI) * (6 - row), r: 4.6 });
  }
}

const HEAD = 'M165 104 C163 70 180 54 200 54 C220 54 237 70 235 104 C234 128 221 148 200 151 C179 148 166 128 165 104 Z';
const CAP = 'M159 108 C152 62 174 36 200 36 C226 36 248 62 241 108 C239 84 226 68 200 66 C174 68 161 84 159 108 Z';
const EAR_L = 'M165 96 C153 92 149 110 152 128 C154 144 160 152 165 148 C169 144 165 136 164 126 C163 114 168 104 165 96 Z';
const EAR_R = 'M235 96 C247 92 251 110 248 128 C246 144 240 152 235 148 C231 144 235 136 236 126 C237 114 232 104 235 96 Z';
const NECK = 'M181 140 C181 158 177 166 166 172 C186 180 214 180 234 172 C223 166 219 158 219 140 C210 150 190 150 181 140 Z';
const TORSO = 'M132 200 C132 180 152 170 172 168 C190 174 210 174 228 168 C248 170 268 180 268 200 C270 240 262 286 252 322 C226 334 174 334 148 322 C138 286 130 240 132 200 Z';
const ARM_L = 'M134 186 C116 184 100 200 96 232 C92 262 92 286 100 302 C110 312 126 308 130 294 C128 268 132 236 142 210 C144 198 142 188 134 186 Z';
const FORE_L = 'M98 294 C100 316 124 332 150 340 L178 346 C186 340 182 330 170 326 C150 320 136 308 130 292 C120 284 102 284 98 294 Z';
/** The same shape on the other side of the body. Paths here use absolute M, C and L only. */
const flip = (d: string) => { let x = true; return d.replace(/-?\d+(\.\d+)?/g, (n) => { const v = x ? String(400 - Number(n)) : n; x = !x; return v; }); };
const ARM_R = flip(ARM_L);
const FORE_R = flip(FORE_L);
const LEGS = 'M40 376 C22 350 56 318 112 314 C150 314 178 330 200 334 C222 330 250 314 288 314 C344 318 378 350 360 376 C350 398 300 410 200 410 C100 410 50 398 40 376 Z';
// The robe falls from the statue's left shoulder (the viewer's right) across the chest.
const ROBE = 'M268 200 C266 184 250 172 230 168 C214 196 180 258 142 314 C144 318 146 322 148 324 C174 336 226 336 252 324 C262 288 270 242 268 200 Z';
const FOLDS = ['M248 182 C230 212 198 266 158 320', 'M260 200 C244 232 214 282 180 328', 'M266 228 C254 258 232 298 206 330', 'M266 262 C258 284 246 310 232 328'];
const HANDS = 'M156 340 C158 330 178 327 200 327 C222 327 242 330 244 340 C242 351 222 355 200 355 C178 355 158 351 156 340 Z';
const THUMBS = 'M184 332 C189 324 196 322 200 324 C204 322 211 324 216 332';
const FOOT_L = 'M118 352 C120 340 140 334 162 338 C174 341 178 350 170 356 C154 364 126 364 118 352 Z';
const FOOT_R = 'M282 352 C280 340 260 334 238 338 C226 341 222 350 230 356 C246 364 274 364 282 352 Z';

function petals(n: number, cx: number, y: number, spread: number, len: number, wid: number, up: boolean) {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const x = cx + t * spread;
    const lean = t * 26;
    const l = len * (1 - 0.18 * Math.abs(t));
    const dir = up ? -1 : 1;
    return { key: `${up ? 'u' : 'd'}${i}`, d: `M0 0 C ${-wid} ${dir * l * 0.3}, ${-wid * 0.8} ${dir * l * 0.85}, 0 ${dir * l} C ${wid * 0.8} ${dir * l * 0.85}, ${wid} ${dir * l * 0.3}, 0 0 Z`, t: `translate(${x.toFixed(1)} ${y}) rotate(${(up ? lean : -lean).toFixed(1)})` };
  });
}
const PETALS_BACK = petals(9, 200, 440, 176, 72, 30, true);
const PETALS_UP = petals(7, 200, 448, 150, 56, 34, true);
const PETALS_DOWN = petals(8, 200, 446, 160, 30, 30, false);

/**
 * A seated Buddha in meditation, drawn as a cast statue: hands in the lap, robe over one shoulder,
 * on a lotus throne. `open` 0 to 1 is how far the eyes have opened.
 */
export function Buddha({ size, metal, id, fore = 'lap' }: { size: number; metal: Metal; id: string; /** `none` leaves out the right forearm, for the one that swings down to touch the earth. */ fore?: 'lap' | 'none' }) {
  const m = metal;
  const u = (n: string) => `url(#${id}-${n})`;
  // Light from the top runs hi to lo down the form. Lamps below turn it round. Backlight leaves the front dark.
  const [a, b, c] = m.from === 'top' ? [m.hi, m.mid, m.lo] : m.from === 'below' ? [m.lo, m.mid, m.hi] : [m.mid, m.lo, m.deep];
  const rimW = m.from === 'behind' ? 3 : 1.6;
  const rimO = m.from === 'behind' ? 0.95 : 0.55;
  return (
    <Svg width={size} height={(size * BOX.h) / BOX.w} viewBox={`0 0 ${BOX.w} ${BOX.h}`}>
      <Defs>
        <LinearGradient id={`${id}-body`} x1="0.2" y1="0" x2="0.8" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="0.5" stopColor={b} /><Stop offset="1" stopColor={c} /></LinearGradient>
        <LinearGradient id={`${id}-limb`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="0.55" stopColor={b} /><Stop offset="1" stopColor={m.deep} /></LinearGradient>
        <LinearGradient id={`${id}-limbR`} x1="1" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={b} /><Stop offset="0.6" stopColor={c} /><Stop offset="1" stopColor={m.deep} /></LinearGradient>
        <RadialGradient id={`${id}-face`} cx="0.42" cy={m.from === 'below' ? '0.85' : '0.3'} r="0.8"><Stop offset="0" stopColor={m.hi} /><Stop offset="0.55" stopColor={m.mid} /><Stop offset="1" stopColor={m.lo} /></RadialGradient>
        <LinearGradient id={`${id}-robe`} x1="1" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={m.robe} /><Stop offset="1" stopColor={m.robeLo} /></LinearGradient>
        <LinearGradient id={`${id}-legs`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={m.from === 'below' ? m.mid : a} /><Stop offset="0.6" stopColor={b} /><Stop offset="1" stopColor={m.from === 'below' ? m.hi : m.deep} /></LinearGradient>
        <RadialGradient id={`${id}-curl`} cx="0.35" cy="0.3" r="0.8"><Stop offset="0" stopColor={m.mid} /><Stop offset="1" stopColor={m.deep} /></RadialGradient>
        <LinearGradient id={`${id}-petal`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={m.hi} /><Stop offset="1" stopColor={m.lo} /></LinearGradient>
        <LinearGradient id={`${id}-petalD`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={m.lo} /><Stop offset="1" stopColor={m.deep} /></LinearGradient>
        <RadialGradient id={`${id}-shade`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor={m.deep} stopOpacity="0.75" /><Stop offset="1" stopColor={m.deep} stopOpacity="0" /></RadialGradient>
        <RadialGradient id={`${id}-shine`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor={m.rim} stopOpacity="0.75" /><Stop offset="1" stopColor={m.rim} stopOpacity="0" /></RadialGradient>
      </Defs>

      {/* The lotus throne: a back row of petals, the seat, then the front rows over the legs' shadow. */}
      {PETALS_BACK.map((p) => <Path key={p.key} d={p.d} transform={p.t} fill={u('petalD')} stroke={m.rim} strokeOpacity={rimO * 0.5} strokeWidth={1} />)}
      <Ellipse cx={200} cy={410} rx={180} ry={24} fill={m.deep} />

      {/* Legs folded in full lotus, the soles turned up on the thighs. */}
      <Path d={LEGS} fill={u('legs')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Ellipse cx={104} cy={348} rx={46} ry={22} fill={u('shine')} opacity={m.from === 'behind' ? 0.12 : 0.45} />
      <Ellipse cx={296} cy={352} rx={40} ry={18} fill={u('shine')} opacity={m.from === 'behind' ? 0.08 : 0.22} />
      <Path d="M92 372 C140 392 260 392 308 372" stroke={m.line} strokeOpacity={0.3} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Path d={FOOT_L} fill={u('limb')} stroke={m.line} strokeOpacity={0.5} strokeWidth={1.2} />
      <Path d={FOOT_R} fill={u('limbR')} stroke={m.line} strokeOpacity={0.5} strokeWidth={1.2} />
      <Path d="M126 346 l0 8 M134 343 l0 9 M142 341 l0 9 M150 340 l0 9 M274 346 l0 8 M266 343 l0 9 M258 341 l0 9 M250 340 l0 9" stroke={m.line} strokeOpacity={0.35} strokeWidth={1.1} strokeLinecap="round" />
      <Ellipse cx={200} cy={372} rx={120} ry={20} fill={u('shade')} opacity={0.7} />

      {/* Torso, with the far arm behind it. */}
      <Path d={ARM_R} fill={u('limbR')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Path d={FORE_R} fill={u('limbR')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Path d={TORSO} fill={u('body')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Ellipse cx={170} cy={222} rx={30} ry={38} fill={u('shine')} opacity={m.from === 'behind' ? 0.1 : 0.5} />
      <Path d="M176 250 C188 262 212 262 224 250" stroke={m.line} strokeOpacity={0.28} strokeWidth={1.6} fill="none" strokeLinecap="round" />
      <Path d={ROBE} fill={u('robe')} stroke={m.line} strokeOpacity={0.45} strokeWidth={1.2} />
      {FOLDS.map((d, i) => <Path key={i} d={d} stroke={m.line} strokeOpacity={0.4} strokeWidth={1.5} fill="none" strokeLinecap="round" />)}
      {FOLDS.map((d, i) => <Path key={`h${i}`} d={d} transform="translate(3 2)" stroke={m.rim} strokeOpacity={m.from === 'behind' ? 0.1 : 0.22} strokeWidth={1} fill="none" strokeLinecap="round" />)}
      <Path d="M230 168 C214 196 180 258 142 314" stroke={m.rim} strokeOpacity={0.5} strokeWidth={1.6} fill="none" />
      {fore === 'lap' ? <Path d={FORE_L} fill={u('limb')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} /> : null}
      <Path d={ARM_L} fill={u('limb')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Ellipse cx={110} cy={244} rx={10} ry={38} fill={u('shine')} opacity={m.from === 'behind' ? 0.1 : 0.45} />
      <Ellipse cx={200} cy={318} rx={70} ry={14} fill={u('shade')} opacity={0.6} />

      {/* Hands resting in the lap, one palm on the other, thumbs touching. */}
      <Path d={HANDS} fill={u('limb')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW * 0.85} />
      <Path d="M156 340 C176 346 224 346 244 340" stroke={m.line} strokeOpacity={0.4} strokeWidth={1.3} fill="none" />
      <Path d="M206 344 l10 -2 M210 348 l12 -3 M194 344 l-10 -2 M190 348 l-12 -3" stroke={m.line} strokeOpacity={0.3} strokeWidth={1.1} fill="none" strokeLinecap="round" />
      <Path d={THUMBS} stroke={m.line} strokeOpacity={0.55} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Path d={THUMBS} stroke={b} strokeWidth={4} fill="none" strokeLinecap="round" />

      {/* Neck with its three folds, then the head. */}
      <Path d={NECK} fill={u('body')} stroke={m.rim} strokeOpacity={rimO * 0.7} strokeWidth={rimW * 0.7} />
      <Ellipse cx={200} cy={152} rx={22} ry={9} fill={u('shade')} />
      <Path d="M184 160 C194 165 206 165 216 160 M181 167 C194 173 206 173 219 167" stroke={m.line} strokeOpacity={0.3} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Path d={EAR_L} fill={u('limb')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW * 0.7} />
      <Path d={EAR_R} fill={u('limbR')} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW * 0.7} />
      <Path d="M158 104 C155 114 156 126 160 136 M242 104 C245 114 244 126 240 136" stroke={m.line} strokeOpacity={0.4} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Path d={CAP} fill={m.deep} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Circle cx={200} cy={30} r={17} fill={m.deep} stroke={m.rim} strokeOpacity={rimO} strokeWidth={rimW} />
      <Path d={HEAD} fill={u('face')} />
      {CURLS.map((k, i) => <Circle key={i} cx={k.x} cy={k.y} r={k.r} fill={u('curl')} stroke={m.rim} strokeOpacity={m.from === 'behind' ? 0.25 : 0.18} strokeWidth={0.7} />)}
      {[[-9, 24], [0, 20], [9, 24], [-5, 32], [5, 32]].map(([dx, y], i) => <Circle key={`t${i}`} cx={200 + dx!} cy={y!} r={4.4} fill={u('curl')} stroke={m.rim} strokeOpacity={0.2} strokeWidth={0.7} />)}
      <Circle cx={200} cy={11} r={4.5} fill={m.hi} stroke={m.rim} strokeWidth={1} />

      {/* The face: brows that run into the nose, lowered lids, a small full mouth. */}
      <G fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M172 104 C180 94 192 96 197 106 C198 116 197 126 194 132 C197 136 203 136 206 132 C203 126 202 116 203 106 C208 96 220 94 228 104" stroke={m.line} strokeOpacity={0.55} strokeWidth={1.8} />
        <Path d="M174 113 C181 118 190 118 196 112 M204 112 C210 118 219 118 226 113" stroke={m.line} strokeOpacity={0.8} strokeWidth={2} />
        <Path d="M175 111 C181 107 190 107 195 110 M205 110 C210 107 219 107 225 111" stroke={m.line} strokeOpacity={0.3} strokeWidth={1.2} />
        <Path d="M192 134 C196 137 204 137 208 134" stroke={m.line} strokeOpacity={0.4} strokeWidth={1.2} />
      </G>
      <Path d="M188 142 C193 139 197 140 200 141 C203 140 207 139 212 142 C206 148 194 148 188 142 Z" fill={m.lo} stroke={m.line} strokeOpacity={0.5} strokeWidth={1} />
      <Path d="M186 141 C190 143 210 143 214 141" stroke={m.line} strokeOpacity={0.6} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      <Ellipse cx={186} cy={88} rx={16} ry={10} fill={u('shine')} opacity={m.from === 'behind' ? 0.12 : 0.55} />
      <Ellipse cx={180} cy={126} rx={8} ry={10} fill={u('shine')} opacity={m.from === 'behind' ? 0.08 : 0.3} />
      <Circle cx={URNA.x} cy={URNA.y} r={3} fill={m.rim} stroke={m.line} strokeOpacity={0.4} strokeWidth={0.8} />

      {/* Front of the throne. */}
      {PETALS_DOWN.map((p) => <Path key={p.key} d={p.d} transform={p.t} fill={u('petalD')} stroke={m.rim} strokeOpacity={rimO * 0.45} strokeWidth={1} />)}
      {PETALS_UP.map((p) => <Path key={p.key} d={p.d} transform={p.t} fill={u('petal')} stroke={m.rim} strokeOpacity={rimO * 0.8} strokeWidth={1.1} />)}
      {PETALS_UP.map((p) => <Path key={`v${p.key}`} d="M0 -6 L0 -44" transform={p.t} stroke={m.line} strokeOpacity={0.25} strokeWidth={1} />)}
    </Svg>
  );
}

/** The elbow the right forearm turns about, and where its fingers meet the ground. */
export const ELBOW = { x: 110, y: 294 };
export const TOUCH = { x: 86, y: 412 };
/** How far the earth-touching forearm is turned back to lie where the lap forearm was, in degrees. */
export const LAP_TURN = -58;
const FORE_DOWN = 'M94 286 C86 312 80 346 79 376 C78 392 79 404 82 411 C86 416 93 413 96 404 C99 380 108 340 126 304 C130 290 104 278 94 286 Z';

/** The right forearm reaching down over the knee, fingers to the ground. Same box as the statue. */
export function ForeDown({ size, metal, id }: { size: number; metal: Metal; id: string }) {
  const m = metal;
  return (
    <Svg width={size} height={(size * BOX.h) / BOX.w} viewBox={`0 0 ${BOX.w} ${BOX.h}`}>
      <Defs><LinearGradient id={`${id}-fd`} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={m.hi} /><Stop offset="0.55" stopColor={m.mid} /><Stop offset="1" stopColor={m.lo} /></LinearGradient></Defs>
      <Path d={FORE_DOWN} fill={`url(#${id}-fd)`} stroke={m.rim} strokeOpacity={0.6} strokeWidth={1.6} />
      <Path d="M84 388 l0 20 M88 388 l0 22 M92 388 l0 20" stroke={m.line} strokeOpacity={0.4} strokeWidth={1.1} strokeLinecap="round" />
      <Path d="M82 372 C88 376 94 376 99 372" stroke={m.line} strokeOpacity={0.35} strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

/** The opened eyes, laid over the statue as the lock opens. Same box as the statue. */
export function OpenEyes({ size, id }: { size: number; id: string }) {
  return (
    <Svg width={size} height={(size * BOX.h) / BOX.w} viewBox={`0 0 ${BOX.w} ${BOX.h}`}>
      <Defs>
        <RadialGradient id={`${id}-eye`} cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#ffffff" stopOpacity="1" /><Stop offset="0.35" stopColor="#fff3c0" stopOpacity="0.9" /><Stop offset="1" stopColor="#ffcf6b" stopOpacity="0" /></RadialGradient>
      </Defs>
      <Ellipse cx={185} cy={112} rx={26} ry={16} fill={`url(#${id}-eye)`} opacity={0.8} />
      <Ellipse cx={215} cy={112} rx={26} ry={16} fill={`url(#${id}-eye)`} opacity={0.8} />
      <Circle cx={URNA.x} cy={URNA.y} r={16} fill={`url(#${id}-eye)`} />
      <Path d="M174 113 C180 105 190 105 196 112 C190 118 181 118 174 113 Z" fill="#fffdf2" stroke="#5e380c" strokeWidth={1.2} />
      <Path d="M204 112 C210 105 220 105 226 113 C219 118 210 118 204 112 Z" fill="#fffdf2" stroke="#5e380c" strokeWidth={1.2} />
      <Circle cx={185.500} cy={112} r={4} fill="#b9791a" /><Circle cx={185.500} cy={112} r={1.8} fill="#2a1606" />
      <Circle cx={214.500} cy={112} r={4} fill="#b9791a" /><Circle cx={214.500} cy={112} r={1.8} fill="#2a1606" />
      <Circle cx={URNA.x} cy={URNA.y} r={3.4} fill="#ffffff" />
    </Svg>
  );
}
