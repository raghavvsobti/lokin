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
export function scene(anchors: readonly Anchor[], width: number, height: number, full = false): Scene {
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
    } else if (!full && isDay(y) && i % 4 === 1) {
      // The full road places its own clouds, clear of the road and the words. See `cloudsFor`.
      clouds.push({ x: fx < 0.5 ? 10 : width - 38, y, w: 26 + SCATTER[i % 16]! * 8 });
    }
  }
  const top = minAt(anchors, 0);
  const foot = minAt(anchors, height);
  return {
    sky, stars, clouds,
    sun: top >= 330 && top <= 900 ? full ? { x: width - 40, y: 40, r: 20 } : { x: width - 22, y: 20, r: 9 } : null,
    moon: foot >= 1200 || foot <= 300 ? full ? { x: 44, y: height - 48, r: 18 } : { x: 20, y: height - 22, r: 8 } : null,
  };
}

/** A small flat-bottomed cloud, `w` wide, with its left end at `x` and its foot at `y`. */
export function cloudPath(x: number, y: number, w: number): string {
  const r = w / 5;
  return `M${x} ${y} a${r} ${r} 0 0 1 ${r * 1.4} ${-r * 0.9} a${r * 1.3} ${r * 1.3} 0 0 1 ${r * 2.3} ${-r * 0.2} a${r} ${r} 0 0 1 ${r * 1.3} ${r * 1.1} Z`;
}

/** A crescent moon as one shape, so it needs no disc in the sky's colour to cut it out. */
export function crescentPath(x: number, y: number, r: number): string {
  const d = 0.625 * r, r2 = r - 1;
  const a = (r * r - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(r * r - a * a);
  // The bite sits up and to the right.
  const at = (s: number) => `${(x + 0.8 * a + s * 0.6 * h).toFixed(2)} ${(y - 0.6 * a + s * 0.8 * h).toFixed(2)}`;
  return `M${at(1)} A${r} ${r} 0 1 1 ${at(-1)} A${r2} ${r2} 0 0 0 ${at(1)} Z`;
}

export type RoadArtProps = {
  width: number; height: number;
  /** The whole road and the part already travelled, as SVG path data. */
  all: string; done: string;
  scene: Scene;
  /** The frame round the sky strip. */
  line: string;
  /** A sky bought in the Spark shop, drawn over the plain sky. */
  look?: SkyLook | null;
};

export const ROAD_W = 20;
/** The lane of the full road. */
export const FULL_W = 24;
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

/** The WCAG light of a colour, 0 to 1. */
function light(color: string): number {
  const p = (i: number) => { const v = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * p(0) + 0.7152 * p(1) + 0.0722 * p(2);
}
/** How well two colours read on each other, 1 to 21. */
export const contrast = (a: string, b: string): number => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
/** Ink or cream, whichever reads better on this sky, or black or white in the middle of a sunset where neither is enough. For small words laid right on the sky. */
export function inkOn(sky: string): string {
  const best = (a: string, b: string) => (contrast(sky, a) >= contrast(sky, b) ? a : b);
  const soft = best('#17140f', '#fbf8f1');
  return contrast(sky, soft) >= 4.5 ? soft : best('#000000', '#ffffff');
}

/** A picture is one of the app's icons by name, or a drawing of its own (24 by 24, line style). */
export type Picture = { name: string } | { d: string };

const D = {
  dumbbell: '<path d="M6.5 8v8M3.5 10v4M17.5 8v8M20.5 10v4M6.5 12h11"/>',
  sit: '<circle cx="12" cy="5.5" r="2.2"/><path d="M12 9.5c-2.4 0-3.9 1.4-4.4 3.700L5 17h14l-2.6-3.800C15.9 10.9 14.4 9.5 12 9.500z"/><path d="M4 20h16"/>',
  diya: '<path d="M4 13.500h16c0 3.8-3.5 6.5-8 6.500s-8-2.7-8-6.500z"/><path d="M12 3.500c1.5 1.9 2.5 3.1 2.5 4.600a2.5 2.5 0 01-5 0c0-1.5 1-2.7 2.5-4.600z"/>',
  bird: '<path d="M16 6.500a3 3 0 00-3 3v1.200l-8 5.300c2 2.4 5 3.4 8 2.900a7 7 0 006-6.900V9.500l2-1.5-2.1-.4A3 3 0 0016 6.500z"/><path d="M10.5 19l-1 2.500M14 19l.5 2.5"/>',
  plate: '<circle cx="13.5" cy="12" r="6"/><circle cx="13.5" cy="12" r="2.5"/><path d="M4 3.500v17M2.5 3.500v4a1.5 1.5 0 003 0v-4"/>',
  bed: '<path d="M3 18.500V6.500M3 14.500h18v4M21 14.500v-2a3 3 0 00-3-3h-7v5"/><circle cx="7" cy="11.5" r="1.8"/>',
  shower: '<path d="M5 20.500V8a4 4 0 018 0"/><path d="M9.5 9h7"/><path d="M11 12.500V14M13.5 12.500v2.500M16 12.500V14"/>',
  case: '<rect x="3" y="7.5" width="18" height="12" rx="2.5"/><path d="M9 7.500V6a2 2 0 012-2h2a2 2 0 012 2v1.500M3 13h18"/>',
  music: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 20.500h8"/>',
  pot: '<path d="M5 10h14v6a3 3 0 01-3 3H8a3 3 0 01-3-3z"/><path d="M3 10h18M9.5 6.500c0-1 1-1 1-2M14 6.500c0-1 1-1 1-2"/>',
  drop: '<path d="M12 3s6 6.2 6 10.500a6 6 0 01-12 0C6 9.2 12 3 12 3z"/>',
  mug: '<path d="M5 9h11v6a4 4 0 01-4 4H9a4 4 0 01-4-4z"/><path d="M16 10.500h1.200a2.4 2.4 0 010 4.800H16"/><path d="M8.5 3v2.500M12.5 3v2.5"/>',
  paw: '<circle cx="7" cy="9" r="1.7"/><circle cx="12" cy="6.5" r="1.7"/><circle cx="17" cy="9" r="1.7"/><path d="M12 12c-2.8 0-5 2.2-5 4.5 0 1.5 1.2 2.5 2.7 2.5.9 0 1.5-.5 2.3-.5s1.4.5 2.3.5c1.5 0 2.7-1 2.7-2.5 0-2.3-2.2-4.5-5-4.500z"/>',
  cart: '<path d="M3 4h2.500l2.2 10.500h10L20 7H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  brush: '<path d="M14 3l7 7-9 4-2-2z"/><path d="M10 12l-6.5 6.500a2 2 0 002.8 2.800L12.8 15"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.7"/>',
  plant: '<path d="M12 21v-8"/><path d="M12 13c0-4-2.5-6-6.5-6 0 4 2.5 6 6.5 6z"/><path d="M12 10.500c0-3.5 2.2-5.5 6-5.5 0 3.5-2.2 5.5-6 5.500z"/>',
  kid: '<circle cx="12" cy="7" r="3.2"/><path d="M6 20c.5-4 2.7-6 6-6s5.5 2 6 6"/>',
};

// The first match wins, so the more exact words come first.
const ICONS: readonly [RegExp, Picture][] = [
  [/\b(car|park\w*|drive|driving|commute|cab|fuel|petrol)\b/i, { name: 'car' }],
  [/\b(back home|reach home|go home|to home|home)\b/i, { name: 'house' }],
  [/\b(birds?|pigeons?)\b/i, { d: D.bird }],
  [/\b(dog|cat|pet|pets)\b/i, { d: D.paw }],
  [/\b(aarti|arti|aarati|pooja|puja|paath|path|pray\w*|mandir|temple|namaz|church|sandhya|diya|jaap|chant\w*|bhajan)\b/i, { d: D.diya }],
  [/\b(meditat\w*|zen|dhyan\w*|breath\w*|mindful\w*|pranayam\w*)\b/i, { d: D.sit }],
  [/\b(gym|workout|work out|lift\w*|weights?|push ?ups?|strength)\b/i, { d: D.dumbbell }],
  [/\b(run|running|walk\w*|jog\w*|yoga|stretch\w*|exercise|steps|cycle|cycling|swim\w*)\b/i, { name: 'walk' }],
  [/\b(wake|rise|morning|sunrise)\b/i, { name: 'today' }],
  [/\b(sleep|bed|bedtime|nap|lights out)\b/i, { d: D.bed }],
  [/\b(night|wind down)\b/i, { name: 'moon' }],
  [/\b(breakfast|lunch|dinner|eat|meal|snack|supper|tiffin)\b/i, { d: D.plate }],
  [/\b(cook\w*|kitchen)\b/i, { d: D.pot }],
  [/\b(tea|coffee|chai)\b/i, { d: D.mug }],
  [/\b(water|hydrate)\b/i, { d: D.drop }],
  [/\b(bath|shower|fresh\w*)\b/i, { d: D.shower }],
  [/\b(brush|teeth|floss|skin\w*|shave|groom\w*)\b/i, { d: D.brush }],
  [/\b(office|work|job|meeting|standup|stand up)\b/i, { d: D.case }],
  [/\b(study|class|college|school|code|coding|homework|course)\b/i, { name: 'laptop' }],
  [/\b(read\w*|book|learn\w*)\b/i, { name: 'learn' }],
  [/\b(journal|write|writing|diary|plan|planning)\b/i, { name: 'pen' }],
  [/\b(music|guitar|piano|sing\w*|practice)\b/i, { d: D.music }],
  [/\b(call|phone|text|message)\b/i, { d: D.phone }],
  [/\b(tv|movie|show|netflix|game|gaming|play)\b/i, { d: D.tv }],
  [/\b(shop\w*|grocer\w*|market|buy)\b/i, { d: D.cart }],
  [/\b(clean\w*|laundry|chores?|dishes|tidy)\b/i, { name: 'shirt' }],
  [/\b(plants?|garden\w*)\b/i, { d: D.plant }],
  [/\b(kids?|family|parents?|mom|dad|friends?)\b/i, { d: D.kid }],
  [/\b(medicine|pills?|vitamins?|meds|supplements?)\b/i, { name: 'pill' }],
  [/\b(budget|money|expenses?|invest\w*|bills?)\b/i, { d: D.money }],
  [/\b(feed)\b/i, { name: 'heart' }],
];

/** A picture for a stop, guessed from its name. A plain tick when nothing fits. */
export function pictureFor(name: string): Picture {
  for (const [re, pic] of ICONS) if (re.test(name)) return pic;
  return { name: 'tick' };
}

/* ---------- road skies bought in the Spark shop ---------- */

/** A bought sky: aurora, rain or city lights, worn as `sky:aurora`. Null is the plain day to night sky. */
export type SkyLook = 'aurora' | 'rain' | 'city';
export const SKY_LOOKS: readonly SkyLook[] = ['aurora', 'rain', 'city'];

/** The sky a worn id names, or null. */
export const skyLookOf = (worn: string | null | undefined): SkyLook | null => {
  const key = worn ? worn.slice(worn.indexOf(':') + 1) : '';
  return (SKY_LOOKS as readonly string[]).includes(key) ? (key as SkyLook) : null;
};

/** One drawn thing of a sky look. Both the web SVG and the Skia drawing read the same list. */
export type SkyLayer =
  | { t: 'path'; d: string; color: string; opacity: number; width: number; /** Moves with the slow clock. */ sway?: boolean }
  | { t: 'rect'; x: number; y: number; w: number; h: number; color: string; opacity: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; opacity: number; width: number; /** Falls with the fast clock. */ fall?: boolean };

/** Rain on the full road repeats exactly after this many px: the scatter has 16 rows. */
export const RAIN_LAP = 22 * 16;

/** Rain streaks fall this far, then start over. The streaks repeat every `RAIN_GAP`. */
export const RAIN_GAP = 22;

/**
 * Everything a bought sky draws over the sky colours and under the road, for a strip `width` by
 * `height`. Fixed scatter, so nothing jumps between draws.
 */
export function skyLayers(look: SkyLook, width: number, height: number): SkyLayer[] {
  const out: SkyLayer[] = [];
  if (look === 'aurora') {
    const hues = ['#5df0a8', '#7aa7ff', '#c08bff'];
    for (let i = 0; i < Math.max(2, Math.floor(height / 150)); i++) {
      const y = 40 + i * 150 + SCATTER[(i * 3) % 16]! * 40;
      const col = hues[i % 3]!;
      out.push({ t: 'path', d: `M0 ${y} C${width * 0.25} ${y - 34} ${width * 0.5} ${y + 30} ${width} ${y - 18}`, color: col, opacity: 0.5, width: 16, sway: true });
      out.push({ t: 'path', d: `M0 ${y + 22} C${width * 0.3} ${y - 6} ${width * 0.6} ${y + 46} ${width} ${y + 8}`, color: hues[(i + 1) % 3]!, opacity: 0.32, width: 10, sway: true });
    }
  } else if (look === 'rain') {
    for (let row = -1; row * RAIN_GAP < height + RAIN_GAP; row++) {
      for (let k = 0; k < Math.max(4, Math.round(width / 34)); k++) {
        const x = 8 + ((k * 0.27 + SCATTER[(row + 5 + k * 3) & 15]! * 0.2) % 1) * (width - 16);
        const y = row * RAIN_GAP + (k % 2) * 9;
        out.push({ t: 'line', x1: x, y1: y, x2: x - 3, y2: y + 11, color: '#d6e8ff', opacity: 0.55, width: 1.4, fall: true });
      }
    }
  } else if (width > 200) {
    // Across a whole screen the city lines both sides, wall to wall, like a street seen from the road.
    for (const left of [true, false]) {
      let y = left ? 0 : -18;
      for (let i = 0; y < height; i++) {
        const w = 20 + Math.round(SCATTER[(i * 5 + (left ? 0 : 7)) % 16]! * 22);
        const h = 44 + Math.round(SCATTER[(i * 3 + (left ? 2 : 9)) % 16]! * 46);
        const x = left ? 0 : width - w;
        out.push({ t: 'rect', x, y, w, h, color: i % 2 ? '#2c3466' : '#1b2140', opacity: 0.92 });
        for (let r = 0; r < Math.floor((h - 8) / 12); r++) {
          for (let cx = 0; cx < Math.floor((w - 5) / 9); cx++) {
            if (SCATTER[(i + r * 3 + cx * 5 + (left ? 1 : 4)) % 16]! > 0.4) out.push({ t: 'rect', x: x + 5 + cx * 9, y: y + 7 + r * 12, w: 4, h: 6, color: '#ffd978', opacity: 0.95 });
          }
        }
        y += h;
      }
    }
  } else {
    for (let i = 0; i * 62 < height - 20; i++) {
      for (const left of [true, false]) {
        const w = 14 + SCATTER[(i * 5 + (left ? 0 : 7)) % 16]! * 10;
        const h = 26 + SCATTER[(i * 3 + (left ? 2 : 9)) % 16]! * 22;
        const x = left ? 6 : width - 6 - w;
        const y = 18 + i * 62 + (left ? 0 : 14);
        out.push({ t: 'rect', x, y: y + (48 - h), w, h, color: '#1b2140', opacity: 0.85 });
        for (let r = 0; r < Math.floor(h / 9); r++) {
          for (let cx = 0; cx < Math.floor(w / 7); cx++) {
            if (SCATTER[(i + r * 3 + cx * 5 + (left ? 1 : 4)) % 16]! > 0.35) out.push({ t: 'rect', x: x + 3 + cx * 7, y: y + (48 - h) + 4 + r * 9, w: 3, h: 4, color: '#ffd978', opacity: 0.95 });
          }
        }
      }
    }
  }
  return out;
}
