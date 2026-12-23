// Draws every Betterish icon from the one Flick in src/theme/flick.ts: the app icon, the Android layers, the splash,
// the favicons, the site's icons and the four mood icons.
// Run: node scripts/make-icons.mjs   (Node 22.18 or newer, and Playwright's Chromium)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

import { dot, FLICK, FLICK_EYES, FLICK_GLINTS, FLICK_LINE, flickSvg } from '../src/theme/flick.ts';

const INK = '#17140f', BUTTER = '#ffd447';
const flick = flickSvg({ body: '#ff5c39', belly: BUTTER, line: INK, warmBody: '', warmBelly: '', disc: '', warmDisc: '' });
const line = (d, w) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (body, belly) => `<path d="${FLICK.body}" fill="${body}" stroke="${INK}" stroke-width="${FLICK_LINE}" stroke-linejoin="round"/><path d="${FLICK.belly}" fill="${belly}"/>`;
const eyes = `<path d="${FLICK_EYES}" fill="${INK}"/><path d="${FLICK_GLINTS}" fill="#fbf8f1"/>`;

const MOODS = {
  blazing: { bg: BUTTER, art: shape('#ff5c39', BUTTER) + eyes + `<path d="${FLICK.grin}" fill="${INK}" stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"/>` },
  warm: { bg: '#f0c892', art: shape('#ff9a84', '#ffecb1') + eyes + line(FLICK.smirk, 2.05) + line(FLICK.brow, 1.62) },
  shivering: { bg: '#92c7ff', art: shape('#dff0ff', '#ffffff') + `<path d="${dot(26.87, 34.45, 3.4)}${dot(37.13, 34.45, 3.4)}" fill="#fff" stroke="${INK}" stroke-width="1.3"/><path d="${dot(27.52, 35.04, 1.35)}${dot(36.48, 35.04, 1.35)}" fill="${INK}"/>` + line(FLICK.shake, 1.73) },
  asleep: { bg: '#7a78b8', art: shape('#8c87ab', '#b9b5d4') + line(FLICK.lids, 1.94) + line(FLICK.calm, 1.84) },
};

/** One colour, the face cut out. Launchers tint it. */
const mono = `<mask id="m"><rect width="64" height="64" fill="#fff"/><path d="${FLICK_EYES}" fill="#000"/><path d="${FLICK.smirk}" fill="none" stroke="#000" stroke-width="2.4" stroke-linecap="round"/><path d="${FLICK.brow}" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/></mask><path d="${FLICK.body}" fill="#fff" mask="url(#m)"/>`;

/** `share` is how much of the square's height the flame takes. */
const square = (art, { bg, share = 0.79 } = {}) => {
  const side = 48.06 / share, x = 32 - side / 2, y = 27.97 - side / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${side} ${side}">${bg ? `<rect x="${x}" y="${y}" width="${side}" height="${side}" fill="${bg}"/>` : ''}${art}</svg>`;
};
const plain = (bg) => square('', { bg });

// Android crops an adaptive layer to its middle two thirds, so the flame is smaller there.
const LAYER = 0.5;
const files = [
  ['assets/images/icon.png', 1024, square(flick, { bg: BUTTER })],
  ['assets/images/android-icon-background.png', 1024, plain(BUTTER)],
  ['assets/images/android-icon-foreground.png', 1024, square(flick, { share: LAYER })],
  ['assets/images/android-icon-monochrome.png', 1024, square(mono, { share: LAYER })],
  ['assets/images/splash-icon.png', 1024, square(flick, { share: 0.64 })],
  ['assets/images/favicon.png', 48, square(flick, { bg: BUTTER, share: 0.9 })],
  ['site/img/favicon.png', 48, square(flick, { bg: BUTTER, share: 0.9 })],
  ['site/img/icon-192.png', 192, square(flick, { bg: BUTTER })],
  ['assets/icons/mood/monochrome.png', 432, square(mono, { share: LAYER })],
  ...Object.entries(MOODS).flatMap(([mood, m]) => [
    [`assets/icons/mood/${mood}-background.png`, 432, plain(m.bg)],
    [`assets/icons/mood/${mood}-foreground.png`, 432, square(m.art, { share: LAYER })],
  ]),
];

mkdirSync('assets/icons/mood', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM });
const page = await browser.newPage();
for (const [path, size, svg] of files) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path, omitBackground: true });
}
await browser.close();
console.log(`${files.length} icons written`);
