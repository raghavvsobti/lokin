import { CALLING_CODES, normalizePhone } from '@/features/squad/logic';
import { cityOfZone, zoneOf } from '@/features/squad/zones';

import { distanceM, geoKey, groupLabel, groupPins, type Geo, type Pin, type Spot } from './logic';

/**
 * Where everyone goes on the map. A saved city is certain. Without one the map still shows the person,
 * at a guess: their time zone, the country of their phone number, or your own time zone. A guess is
 * always drawn and worded as a guess.
 */
export type How = 'city' | 'zone' | 'phone' | 'none';
export type Placed = Spot & { how: How; /** What to call the place: a city, or a country for a phone guess. */ place: string };

/** The rough middle of each country the app knows a calling code for. */
const MIDDLE: Record<string, [string, number, number]> = {
  IN: ['India', 22.6, 78.9], US: ['the US', 39.5, -98.4], GB: ['the UK', 53.4, -1.9], IE: ['Ireland', 53.3, -7.8], AU: ['Australia', -25.3, 134.5], NZ: ['New Zealand', -41.5, 173.2],
  AE: ['the UAE', 24.2, 54.6], SA: ['Saudi Arabia', 24.1, 45.1], QA: ['Qatar', 25.3, 51.2], SG: ['Singapore', 1.35, 103.82], MY: ['Malaysia', 3.9, 102.2], DE: ['Germany', 51.1, 10.3],
  FR: ['France', 46.7, 2.5], ES: ['Spain', 40.2, -3.6], IT: ['Italy', 42.8, 12.6], NL: ['the Netherlands', 52.2, 5.4], BE: ['Belgium', 50.7, 4.6], CH: ['Switzerland', 46.8, 8.2],
  AT: ['Austria', 47.6, 14.1], SE: ['Sweden', 60.1, 15.2], NO: ['Norway', 61.2, 9.0], DK: ['Denmark', 56.0, 9.5], PL: ['Poland', 52.1, 19.4], PT: ['Portugal', 39.6, -8.1],
  BR: ['Brazil', -12.5, -50.5], MX: ['Mexico', 23.6, -102.4], ZA: ['South Africa', -29.6, 24.7], NG: ['Nigeria', 9.4, 8.1], KE: ['Kenya', 0.4, 37.9], PK: ['Pakistan', 30.1, 69.6],
  BD: ['Bangladesh', 23.9, 90.3], LK: ['Sri Lanka', 7.6, 80.7], NP: ['Nepal', 28.2, 83.9], JP: ['Japan', 36.4, 138.3], KR: ['South Korea', 36.4, 127.8], CN: ['China', 35.2, 104.0],
  HK: ['Hong Kong', 22.33, 114.16], PH: ['the Philippines', 12.4, 122.6], ID: ['Indonesia', -2.6, 117.5], TH: ['Thailand', 15.3, 101.0], VN: ['Vietnam', 16.2, 107.3],
};
/** Longest first, so +971 is the UAE and not something shorter. +1 reads as the US. */
const CODES = Object.entries(CALLING_CODES).filter(([cc]) => cc in MIDDLE).map(([cc, code]) => ({ cc, code })).sort((a, b) => b.code.length - a.code.length);

/** The country a full phone number belongs to, or null for a number with no country code. */
export function countryOfPhone(phone: string | undefined): string | null {
  const full = phone ? normalizePhone(phone) : '';
  if (!full.startsWith('+')) return null;
  return CODES.find((x) => full.startsWith(`+${x.code}`))?.cc ?? null;
}

type Someone = { id: string; city?: string; tz?: string; phone?: string };

/** The spot for one person. Never null: everyone is on the map. */
export function placeOf(p: Someone, geo: Geo, homeTz: string): Placed {
  const city = p.city?.trim();
  const at = city ? geo[geoKey(p.id, city)] : undefined;
  if (at) return { lat: at.lat, lng: at.lng, how: 'city', place: city! };
  const zone = zoneOf(p.tz);
  if (zone) return { lat: zone.lat, lng: zone.lng, how: 'zone', place: cityOfZone(zone.tz) };
  const m = MIDDLE[countryOfPhone(p.phone) ?? ''];
  if (m) return { lat: m[1], lng: m[2], how: 'phone', place: m[0] };
  const mine = zoneOf(homeTz);
  return { lat: mine?.lat ?? 20, lng: mine?.lng ?? 0, how: 'none', place: mine?.city ?? 'the map' };
}

/** The short line under a name in a list. */
export function placeLine(at: Placed): string {
  if (at.how === 'city') return at.place;
  if (at.how === 'zone') return `${at.place} time, a guess`;
  if (at.how === 'phone') return `Somewhere in ${at.place}, a guess`;
  return 'No city yet, parked near you';
}

/** The honest line on a guessed person's card. `city` is what was typed, when it was not found. */
export function guessLine(at: Placed, city?: string): string {
  if (city?.trim()) return `The map could not find “${city.trim()}”. This spot is a guess.`;
  if (at.how === 'zone') return 'A guess from their time zone. Set their city to pin them.';
  if (at.how === 'phone') return 'A guess from their phone number. Set their city to pin them.';
  return 'Nothing to go by yet, so they sit near you. Set their city to pin them.';
}

/* ---------- bunches: people too close together to draw apart ---------- */

/** The most faces one bunch draws. The last one becomes a count past this. */
export const BUNCH_MAX = 37;
/** How big each face in a bunch of `n` is, in px. */
export const bunchFace = (n: number): number => (n <= 3 ? 44 : n <= 7 ? 38 : n <= 19 ? 32 : 26);
/** Up to this many faces are big enough to tap one by one. */
export const TAP_MAX = 7;

const cells = new Map<number, [number, number][]>();
/** `n` spots packed like honeycomb around 0,0, one unit apart, top row first. */
export function honeycomb(n: number): [number, number][] {
  const have = cells.get(n);
  if (have) return have;
  const grid: [number, number][] = [];
  for (let r = -5; r <= 5; r++) for (let q = -5; q <= 5; q++) grid.push([q + r / 2, r * 0.8660254]);
  let best: [number, number][] = [];
  let bestR = Infinity;
  // Around a cell, between two cells, or between three: whichever packs this many tightest.
  for (const [ox, oy] of [[0, 0], [0.5, 0], [0.5, 0.2886751]] as const) {
    const near = grid.map(([x, y]): [number, number] => [x - ox, y - oy]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || a[1] - b[1] || a[0] - b[0]).slice(0, n);
    const r = Math.max(0, ...near.map((p) => Math.hypot(...p)));
    if (r < bestR - 1e-6) { best = near; bestR = r; }
  }
  // The middle face leads, so the first person is drawn there.
  cells.set(n, best);
  return best;
}

/** Half the width of a bunch of `n`, in px. */
export function bunchRadius(n: number): number {
  if (n <= 1) return 28;
  const k = Math.min(n, BUNCH_MAX);
  const s = bunchFace(k);
  return Math.max(...honeycomb(k).map((p) => Math.hypot(...p))) * (s + 3) + s / 2 + 3;
}

/** How far a bunch reaches above and below its middle, in px. A row of two is wide and not tall. */
export function bunchReach(n: number): { up: number; down: number } {
  const k = Math.min(Math.max(1, n), BUNCH_MAX);
  const s = bunchFace(k);
  const ys = honeycomb(k).map((p) => p[1] * (s + 3));
  return { up: s / 2 + 3 - Math.min(...ys), down: s / 2 + 3 + Math.max(...ys) };
}

const EARTH_ROUND = 40_075_017;
/** Screen px between two spots at a map zoom. */
export function pxApart(a: Spot, b: Spot, zoom: number): number {
  const cos = Math.max(0.25, Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180));
  return (distanceM(a, b) / EARTH_ROUND) * 512 * 2 ** zoom / cos;
}

export type Folk = Pin & { name: string; city: string; how: How };
export type Bunch<T extends Folk> = { lead: T; folk: T[]; label: string; place: string };

/**
 * Everyone, gathered so that no face covers another at this zoom. People in one place are always one
 * bunch. Bunches that would overlap join up, and come apart again as you zoom in.
 */
export function bunches<T extends Folk>(folk: readonly T[], zoom: number): Bunch<T>[] {
  // Certain spots lead, so a bunch never points at a guess while it holds someone with a city.
  const sorted = [...folk].sort((a, b) => Number(a.how !== 'city') - Number(b.how !== 'city'));
  let groups = groupPins(sorted);
  for (let joined = true; joined;) {
    joined = false;
    const out: T[][] = [];
    for (const g of groups) {
      const near = out.find((o) => pxApart(o[0]!, g[0]!, zoom) < (bunchRadius(o.length) + bunchRadius(g.length)) * 0.85);
      if (near) { near.push(...g); joined = true; } else out.push([...g]);
    }
    groups = out;
  }
  return groups.map((g) => ({
    lead: g[0]!, folk: g, label: groupLabel(g.map((f) => f.name)),
    place: g.every((f) => f.city === g[0]!.city) ? g[0]!.city : '',
  }));
}

/** Zoom in half steps, so bunches only change when it matters. */
export const zoomStep = (zoom: number): number => Math.round(zoom * 2) / 2;

/** How many people in a bubble have a city you saved. The warm glow on the map only counts these. */
export const sureIn = (f: { folk: readonly { guess: boolean }[] }): number => f.folk.reduce((n, x) => n + (x.guess ? 0 : 1), 0);
