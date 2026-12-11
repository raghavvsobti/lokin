import { SvgXml } from 'react-native-svg';

/**
 * The lokin mark, drawn to match the app icon (scripts/make-icon.py): a cream sticker padlock
 * with an ink outline and hard shadow, tilted a little, with a flame for a keyhole.
 * Coordinates are the icon script's, centred on the lock.
 */
const SHACKLE = 'M-112 -20V-110A112 112 0 0 1 112 -110V-20';
const BODY = '<rect x="-200" y="-50" width="400" height="300" rx="92"/>';
const FLAME = 'M0 -8C52 46 74 84 74 122C74 166 40 196 0 196C-40 196 -74 166 -74 122C-74 96 -58 76 -44 58C-36 78 -24 84 -16 84C-22 50 -14 18 0 -8Z';
const CORE = 'M4 96C30 122 38 138 38 152C38 172 22 184 2 184C-18 184 -34 172 -34 152C-34 132 -12 122 4 96Z';

function lock(ink: string, cream: string, pop: string, butter: string): string {
  const shape = (fill: string, stroke: string, sw: number, w: number) =>
    `<path d="${SHACKLE}" fill="none" stroke="${stroke}" stroke-width="${w}"/>` +
    `<g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round">${BODY}</g>`;
  return `<g transform="rotate(-7)">` +
    `<g transform="translate(22 26)">${shape(ink, ink, 36, 100)}</g>` +
    shape(ink, ink, 36, 100) +
    `<path d="${SHACKLE}" fill="none" stroke="${cream}" stroke-width="64"/>` +
    `<g fill="${cream}">${BODY}</g>` +
    `<clipPath id="b">${BODY}</clipPath><rect x="-220" y="170" width="440" height="100" fill="${butter}" fill-opacity="0.28" clip-path="url(#b)"/>` +
    `<path d="${FLAME}" fill="${pop}" stroke="${ink}" stroke-width="20" stroke-linejoin="round"/>` +
    `<path d="${CORE}" fill="${butter}"/>` +
    `</g>`;
}

const INK = '#17140f';
const CREAM = '#fbf8f1';
const POP = '#ff5c39';
const BUTTER = '#ffd447';

/** The lock alone, transparent around it. */
export const MARK_XML = `<svg viewBox="-280 -300 560 580" xmlns="http://www.w3.org/2000/svg">${lock(INK, CREAM, POP, BUTTER)}</svg>`;

/** The app icon tile: tomato sunrise behind the lock. */
export const TILE_XML = `<svg viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">` +
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8054"/><stop offset="1" stop-color="#ed4521"/></linearGradient>` +
  `<radialGradient id="s" cx="0.5" cy="0.54" r="0.33"><stop offset="0" stop-color="${BUTTER}" stop-opacity="0.9"/><stop offset="0.6" stop-color="${BUTTER}" stop-opacity="0.4"/><stop offset="1" stop-color="${BUTTER}" stop-opacity="0"/></radialGradient></defs>` +
  `<rect width="1024" height="1024" rx="300" fill="url(#g)"/><rect width="1024" height="1024" rx="300" fill="url(#s)"/>` +
  `<g transform="translate(504 528) scale(1.42)">${lock(INK, CREAM, POP, BUTTER)}</g></svg>`;

/** The mark. `tile` draws it on its tomato square, like the home screen icon. */
export function BrandMark({ size, tile }: { size: number; tile?: boolean }) {
  return <SvgXml xml={tile ? TILE_XML : MARK_XML} width={size} height={tile ? size : size * (580 / 560)} />;
}
