/** The sky behind the road: what the light is like at each hour, so the road runs through the day. */
const SKY: readonly [number, string][] = [
  [0, '#141833'], [300, '#141833'], [345, '#ffb38a'], [420, '#ffe0a8'], [540, '#bfe3ff'], [780, '#8ecbff'],
  [990, '#bfe3ff'], [1050, '#ffd27a'], [1110, '#ff8a5c'], [1170, '#3a3566'], [1260, '#141833'], [1440, '#141833'],
];

export type Anchor = { min: number; y: number };
export type SkyStop = { offset: number; color: string };
export type Dot = { x: number; y: number; r: number };
export type Scene = { sky: SkyStop[]; stars: Dot[]; clouds: { x: number; y: number; w: number }[]; sun: Dot | null; moon: Dot | null };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');

function mixHex(a: string, b: string, t: number): string {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${hex(lerp(p(a, 0), p(b, 0), t))}${hex(lerp(p(a, 1), p(b, 1), t))}${hex(lerp(p(a, 2), p(b, 2), t))}`;
}

/** The sky colour at a minute of the day. */
export function skyAt(min: number): string {
  const m = Math.min(1440, Math.max(0, min));
  for (let i = 1; i < SKY.length; i++) {
    const [t1, c1] = SKY[i]!;
    const [t0, c0] = SKY[i - 1]!;
    if (m <= t1) return mixHex(c0, c1, t1 === t0 ? 0 : (m - t0) / (t1 - t0));
  }
  return SKY[SKY.length - 1]![1];
}

/** The minute of the day a height on the road stands for. Anchors are in time and height order. */
export function minAt(anchors: readonly Anchor[], y: number): number {
  if (anchors.length === 0) return 720;
  const first = anchors[0]!;
  const last = anchors[anchors.length - 1]!;
  if (y <= first.y) return first.min;
  for (let i = 1; i < anchors.length; i++) {
    const a = anchors[i - 1]!;
    const b = anchors[i]!;
    if (y <= b.y) return lerp(a.min, b.min, b.y === a.y ? 0 : (y - a.y) / (b.y - a.y));
  }
  return last.min;
}

// A small fixed scatter, so the stars and clouds never jump between draws.
const SCATTER = [0.13, 0.71, 0.38, 0.92, 0.27, 0.58, 0.84, 0.06, 0.47, 0.66, 0.19, 0.79, 0.33, 0.52, 0.97, 0.24];

/**
 * Everything drawn behind the road for a strip `width` by `height`: the sky from top to bottom,
 * stars where it is night, clouds where it is day, a sun near the top of a morning and a moon near
 * the foot of a night.
 */
export function scene(anchors: readonly Anchor[], width: number, height: number): Scene {
  const steps = Math.max(2, Math.min(48, Math.round(height / 16)));
  const sky: SkyStop[] = [];
  for (let i = 0; i <= steps; i++) sky.push({ offset: i / steps, color: skyAt(minAt(anchors, (height * i) / steps)) });
  const isNight = (y: number) => { const m = minAt(anchors, y); return m >= 1185 || m <= 320; };
  const isDay = (y: number) => { const m = minAt(anchors, y); return m >= 480 && m <= 1020; };
  const stars: Dot[] = [];
  const clouds: Scene['clouds'] = [];
  const rows = Math.floor(height / 26);
  for (let i = 0; i < rows; i++) {
    const y = 14 + i * 26 + SCATTER[i % 16]! * 12;
    if (y > height - 10) break;
    const fx = SCATTER[(i * 7 + 3) % 16]!;
    if (isNight(y)) {
      stars.push({ x: 12 + fx * (width - 24), y, r: 0.9 + SCATTER[(i * 5) % 16]! * 1.1 });
      stars.push({ x: 12 + SCATTER[(i * 11 + 5) % 16]! * (width - 24), y: y + 11, r: 0.7 + fx * 0.8 });
    } else if (isDay(y) && i % 4 === 1) {
      clouds.push({ x: fx < 0.5 ? 10 : width - 38, y, w: 26 + SCATTER[i % 16]! * 8 });
    }
  }
  const top = minAt(anchors, 0);
  const foot = minAt(anchors, height);
  return {
    sky, stars, clouds,
    sun: top >= 330 && top <= 900 ? { x: width - 22, y: 20, r: 9 } : null,
    moon: foot >= 1200 || foot <= 300 ? { x: 20, y: height - 22, r: 8 } : null,
  };
}

export type RoadArtProps = {
  width: number; height: number;
  /** The whole road and the part already travelled, as SVG path data. */
  all: string; done: string;
  scene: Scene;
  /** The frame round the sky strip. */
  line: string;
};

export const ROAD_W = 20;
export const ASPHALT = '#2e2c36';
export const EDGE = '#fbf8f1';
export const LIT = '#ffd447';

/** How bright a colour is, 0 (black) to 1 (white). */
export function lum(color: string): number {
  const p = (i: number) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) / 255;
  return 0.2126 * p(0) + 0.7152 * p(1) + 0.0722 * p(2);
}

/** The text colour that reads on a sky colour: ink by day, cream by night. */
export const onSky = (color: string): string => (lum(color) > 0.5 ? '#17140f' : '#fbf8f1');

const ICONS: readonly [RegExp, string][] = [
  [/\b(wake|rise|morning)\b/i, 'today'],
  [/\b(sleep|bed|night|lights out)\b/i, 'moon'],
  [/\b(gym|workout|work out|lift\w*|run|walk|jog|yoga|stretch\w*|exercise)\b/i, 'walk'],
  [/\b(meditat\w*|zen|pooja|puja|paath|pray\w*|breath\w*)\b/i, 'grow'],
  [/\b(office|work|study|class|college|school|code|meeting)\b/i, 'laptop'],
  [/\b(read\w*|book|learn\w*)\b/i, 'learn'],
  [/\b(commute|drive|head to|travel|to home|to office)\b/i, 'car'],
  [/\b(breakfast|lunch|dinner|eat|meal|tea|coffee|water)\b/i, 'cup'],
  [/\b(bath|shower|fresh\w*|brush|skin\w*|shave)\b/i, 'face'],
  [/\b(journal|write|diary|plan)\b/i, 'pen'],
  [/\b(home|clean\w*|laundry|cook\w*|chores?)\b/i, 'house'],
  [/\b(call|family|friends?|kids?|feed)\b/i, 'heart'],
  [/\b(medicine|pills?|vitamins?)\b/i, 'pill'],
];

/** A picture for a stop, guessed from its name. A plain tick when nothing fits. */
export function iconFor(name: string): string {
  for (const [re, icon] of ICONS) if (re.test(name)) return icon;
  return 'tick';
}
