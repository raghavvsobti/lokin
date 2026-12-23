/**
 * Flick, the Betterish flame, as plain shapes and colours. The one place the character is drawn: the app
 * (`src/features/flame`), the logo (`src/ui/brand.tsx`), the ring screen, the flame over a Reel and the icon
 * script (`scripts/make-icons.mjs`) all read it. It imports nothing, so a script can load it as it is.
 *
 * A 64 by 64 grid, standing on y = 52. The tip flicks to one side.
 */
export const FLICK = {
  body: 'M15.26 35.26C15.26 29.86 17.42 26.62 20.12 23.92C20.12 27.16 21.74 29.32 23.9 29.32C22.82 21.22 27.68 9.34 40.64 3.94C37.4 8.8 37.94 13.66 41.18 18.52C44.96 23.92 48.74 28.78 48.74 35.26A16.74 16.74 0 0 1 15.26 35.26Z',
  belly: 'M32 25C38.48 28.24 42.26 32.02 42.26 36.88A10.26 9.18 0 0 1 21.74 36.88C21.74 32.02 25.52 28.24 32 25Z',
  smirk: 'M27.68 40.66C30.38 43.09 34.7 42.55 37.13 39.04',
  brow: 'M34.7 29.59Q37.13 27.97 39.83 29.32',
  grin: 'M27.95 39.31H36.05Q35.51 44.17 32 44.17Q28.49 44.17 27.95 39.31Z',
  shake: 'M27.68 41.74q1.46 -2.05 2.86 0t2.86 0t2.86 0',
  lids: 'M24.44 34.72q2.7 2.48 5.4 0M34.16 34.72q2.7 2.48 5.4 0',
  calm: 'M30.11 40.66q1.89 1.62 3.78 0',
} as const;

/** The outline's weight on the 64 grid. */
export const FLICK_LINE = 2.6;

/** A circle as a path. */
export const dot = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

export const FLICK_EYES = [27.14, 36.86].map((x) => dot(x, 34.72, 2.7)).join('');
export const FLICK_GLINTS = [28.06, 37.78].map((x) => dot(x, 33.8, 0.86)).join('');

/** What Flick wears: the theme's own colours. */
export type FlickInk = { body: string; belly: string; line: string; warmBody: string; warmBelly: string; disc: string; warmDisc: string };

/** The parts of a theme Flick reads. */
type Wearable = { light: { pop: string; ink: string }; dark: { pop: string }; hero: { pop: string; butter: string; sand: string }; pro?: boolean; belly?: string };

const mix = (a: string, b: string, t: number): string => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

/**
 * One rule for every theme: the body takes the accent, the belly the lightest tint, the outline the ink.
 * Warm is the same pair, paler. Shivering and asleep keep their own colours, so a mood always reads the same.
 */
export function flickInk(t: Wearable, dark = false): FlickInk {
  const body = dark ? t.dark.pop : t.light.pop;
  const belly = t.belly ?? (t.pro ? t.hero.pop : t.hero.butter);
  return { body, belly, line: t.light.ink, warmBody: mix(body, '#ffffff', 0.38), warmBelly: mix(belly, '#ffffff', 0.55), disc: t.hero.butter, warmDisc: t.hero.sand };
}

/** Flick happy, as SVG markup on the 64 grid. */
export const flickSvg = (i: FlickInk): string =>
  `<path d="${FLICK.body}" fill="${i.body}" stroke="${i.line}" stroke-width="${FLICK_LINE}" stroke-linejoin="round"/>` +
  `<path d="${FLICK.belly}" fill="${i.belly}"/>` +
  `<path d="${FLICK_EYES}" fill="${i.line}"/><path d="${FLICK_GLINTS}" fill="#fbf8f1"/>` +
  `<path d="${FLICK.smirk}" fill="none" stroke="${i.line}" stroke-width="2.05" stroke-linecap="round"/>` +
  `<path d="${FLICK.brow}" fill="none" stroke="${i.line}" stroke-width="1.62" stroke-linecap="round"/>`;

/** The square an icon crops Flick to: about four fifths of the tile is flame. */
export const TILE_BOX = { x: 1.6, y: -2.4, side: 60.8 } as const;

/** The wordmark in Gabarito 800, as outlines, so it looks the same on every device. The "ish" leans, and a flame dots the i. */
export const WORDMARK = {
  box: { x: 2, y: -88, w: 384, h: 92 },
  better: 'M32.7 1.3Q26.4 1.3 21.7 -1.8Q16.9 -4.9 14.3 -10.7Q11.6 -16.5 11.6 -24.5Q11.6 -33 14.2 -38.8Q16.8 -44.5 21.5 -47.4Q26.2 -50.3 32.6 -50.3Q39.1 -50.3 44.2 -47Q49.4 -43.7 52.3 -37.9Q55.2 -32 55.2 -24.5Q55.2 -17.1 52.4 -11.2Q49.5 -5.3 44.5 -2Q39.4 1.3 32.7 1.3ZM4.8 0V-68.1H21V-34.5H20.1V-13.4H21L16.8 0ZM29.5 -14.3Q33.4 -14.3 36 -17.1Q38.7 -20 38.7 -24.5Q38.7 -28.9 36 -31.9Q33.4 -34.8 29.5 -34.8Q25.6 -34.8 22.9 -31.9Q20.2 -28.9 20.2 -24.5Q20.2 -20 22.9 -17.1Q25.6 -14.3 29.5 -14.3ZM79.3 0.9Q71.9 0.9 66.4 -2.2Q60.8 -5.3 57.7 -11Q54.6 -16.7 54.6 -24.5Q54.6 -32 57.7 -37.8Q60.8 -43.6 66.4 -47Q71.9 -50.3 79.3 -50.3Q87 -50.3 92.5 -46.8Q98 -43.3 101 -37.6Q104 -31.8 104 -24.7Q104 -23.1 103.9 -21.8Q103.8 -20.5 103.6 -19.7H66.7V-30.7H91.1L89.7 -27.1Q89.7 -31.8 87.2 -34.8Q84.7 -37.8 79.5 -37.8Q74.7 -37.8 71.9 -35Q69.1 -32.2 69.1 -27.5V-22Q69.1 -16.9 72.1 -14.2Q75.1 -11.4 80.5 -11.4Q84.8 -11.4 87.4 -13.1Q89.9 -14.7 91.6 -17.3L102.4 -11.5Q99.3 -5.8 93.3 -2.5Q87.3 0.9 79.3 0.9ZM129.8 0.8Q121.1 0.8 116.2 -3.3Q111.2 -7.4 111.2 -16.9V-48.4L111 -49L114.4 -60.9H127.4V-21.3Q127.4 -17.7 129.1 -16.2Q130.7 -14.7 133.4 -14.7Q134.9 -14.7 136.2 -15Q137.6 -15.3 138.5 -15.6V-0.4Q136.6 0.2 134.5 0.5Q132.4 0.8 129.8 0.8ZM103.6 -34V-49H138.5V-34ZM166.8 0.8Q158.1 0.8 153.2 -3.3Q148.2 -7.4 148.2 -16.9V-48.4L148 -49L151.4 -60.9H164.4V-21.3Q164.4 -17.7 166.1 -16.2Q167.7 -14.7 170.4 -14.7Q171.9 -14.7 173.2 -15Q174.6 -15.3 175.5 -15.6V-0.4Q173.6 0.2 171.5 0.5Q169.4 0.8 166.8 0.8ZM140.6 -34V-49H175.5V-34ZM201.8 0.9Q194.4 0.9 188.9 -2.2Q183.3 -5.3 180.2 -11Q177.1 -16.7 177.1 -24.5Q177.1 -32 180.2 -37.8Q183.3 -43.6 188.9 -47Q194.4 -50.3 201.8 -50.3Q209.5 -50.3 215 -46.8Q220.5 -43.3 223.5 -37.6Q226.5 -31.8 226.5 -24.7Q226.5 -23.1 226.4 -21.8Q226.3 -20.5 226.1 -19.7H189.2V-30.7H213.6L212.2 -27.1Q212.2 -31.8 209.7 -34.8Q207.2 -37.8 202 -37.8Q197.2 -37.8 194.4 -35Q191.6 -32.2 191.6 -27.5V-22Q191.6 -16.9 194.6 -14.2Q197.6 -11.4 203 -11.4Q207.3 -11.4 209.9 -13.1Q212.4 -14.7 214.1 -17.3L224.9 -11.5Q221.8 -5.8 215.8 -2.5Q209.8 0.9 201.8 0.9ZM241.2 -49 245.4 -35.3V0H229.2V-49ZM241.6 -25.8 239 -26.9V-39.7L240 -40.8Q241.2 -42.6 243.6 -44.8Q245.9 -47 249 -48.7Q252 -50.3 255.3 -50.3Q256.9 -50.3 258.2 -50.1Q259.5 -49.8 260.2 -49.3V-34.5H256.9Q250.7 -34.5 246.9 -32.5Q243 -30.4 241.6 -25.8Z',
  ish: 'M286.4 -2.6 270.3 -0.6 264.3 -49.2 280.5 -51.2ZM310.9 -4Q304.8 -3.2 299.3 -4.8Q293.8 -6.4 288.6 -11.4L296 -21.3Q299.9 -18.3 303.4 -17.3Q306.9 -16.2 310.5 -16.6Q312.3 -16.8 313.4 -17.7Q314.5 -18.6 314.4 -19.7Q314.2 -20.7 313.4 -21.3Q312.6 -21.9 310.3 -22.3Q307.9 -22.8 303.5 -23.3Q295.5 -24.3 291.3 -27.6Q287.2 -30.9 286.5 -36.9Q285.9 -41.4 287.8 -45.4Q289.8 -49.4 293.9 -52.2Q298.1 -55 304.2 -55.7Q311.4 -56.6 316.8 -54.6Q322.2 -52.5 326.1 -49.2L317.7 -39.6Q315 -41.4 311.6 -42.3Q308.3 -43.1 304.5 -42.7Q302.5 -42.4 301.3 -41.6Q300.1 -40.8 300.2 -39.6Q300.4 -38.5 302.2 -37.9Q304 -37.3 309.7 -36.7Q319 -35.6 323.5 -32.3Q328 -28.9 328.8 -22.5Q329.4 -17.7 327.3 -13.8Q325.2 -9.9 321 -7.3Q316.7 -4.7 310.9 -4ZM333.5 -8.4 325.2 -76 341.3 -77.9 349.6 -10.3ZM363.7 -12.1 360.2 -40.1Q359.8 -43.8 358.4 -44.9Q357.1 -45.9 354.8 -45.6Q353.1 -45.4 351.3 -44.6Q349.5 -43.7 347.8 -42.2Q346.1 -40.7 344.6 -38.8L337.9 -48.7Q340 -51.8 343.1 -54.6Q346.1 -57.5 349.8 -59.5Q353.6 -61.5 357.9 -62Q362.8 -62.6 366.1 -61.3Q369.4 -60 371.4 -57.4Q373.4 -54.8 374.5 -51.3Q375.6 -47.8 376.1 -43.9L379.7 -14Z',
  dot: 'translate(265.4 0) rotate(-7) translate(13.5 -55) scale(0.56) translate(-32 -52)',
} as const;

export const wordmarkSvg = (ink: string, flame: string): string =>
  `<path d="${WORDMARK.better}${WORDMARK.ish}" fill="${ink}"/><path d="${FLICK.body}" fill="${flame}" transform="${WORDMARK.dot}"/>`;
