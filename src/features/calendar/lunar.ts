/**
 * Tithi (lunar day) from the sun and moon positions, using low-precision
 * formulas (about 0.3 degrees for the moon). A tithi is 12 degrees of moon-sun
 * elongation, so the result can be a few minutes off at a tithi boundary.
 * That is why every computed fast date is shown for the user to confirm.
 */

import { atMin, parseDay, type Day, type Ms } from '@/lib/time';

const RAD = Math.PI / 180;
const norm = (deg: number) => ((deg % 360) + 360) % 360;

/** Days since J2000.0 (1 Jan 2000, 12:00 UTC). */
function daysSinceJ2000(date: Date) {
  return date.getTime() / 86400000 - 10957.5;
}

function sunLongitude(d: number) {
  const L = 280.46 + 0.9856474 * d;
  const g = (357.528 + 0.9856003 * d) * RAD;
  return norm(L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
}

function moonLongitude(d: number) {
  const L0 = 218.316 + 13.176396 * d;
  const Mm = (134.963 + 13.064993 * d) * RAD;
  const D = (297.85 + 12.190749 * d) * RAD;
  const Ms = (357.529 + 0.98560028 * d) * RAD;
  const F = (93.272 + 13.22935 * d) * RAD;
  return norm(
    L0 +
      6.289 * Math.sin(Mm) +
      1.274 * Math.sin(2 * D - Mm) +
      0.658 * Math.sin(2 * D) +
      0.214 * Math.sin(2 * Mm) -
      0.186 * Math.sin(Ms) -
      0.114 * Math.sin(2 * F) -
      0.059 * Math.sin(2 * D - 2 * Mm) -
      0.057 * Math.sin(2 * D - Ms - Mm) +
      0.053 * Math.sin(2 * D + Mm),
  );
}

/** Tithi 1..30 at a moment. 1-15 waxing (Shukla), 16-30 waning (Krishna). 15 = Purnima, 30 = Amavasya. */
export function tithiAt(date: Date) {
  const d = daysSinceJ2000(date);
  const elong = norm(moonLongitude(d) - sunLongitude(d));
  return Math.floor(elong / 12) + 1;
}

/** Where the tithi is worked out for: a place and its zone. */
export type Place = { city: string; lat: number; lng: number; tz: string };

/**
 * Sunrise in epoch ms on a local calendar day at a place (the NOAA sunrise equation, within a few
 * minutes). Returns 6:00 local clock time in the place's zone when the sun does not rise or set that day.
 */
export function sunriseAt(day: Day, place: Pick<Place, 'lat' | 'lng' | 'tz'>): Ms {
  const { y, m, d } = parseDay(day);
  const noonUtc = Date.UTC(y, m - 1, d, 12, 0, 0);
  const julian = noonUtc / 86400000 + 2440587.5;
  const n = Math.round(julian - 2451545.0 + 0.0008);
  const jStar = n - place.lng / 360;
  const M = norm(357.5291 + 0.98560028 * jStar);
  const Mr = M * RAD;
  const C = 1.9148 * Math.sin(Mr) + 0.02 * Math.sin(2 * Mr) + 0.0003 * Math.sin(3 * Mr);
  const lambda = norm(M + C + 180 + 102.9372);
  const lr = lambda * RAD;
  const transit = 2451545.0 + jStar + 0.0053 * Math.sin(Mr) - 0.0069 * Math.sin(2 * lr);
  const decl = Math.asin(Math.sin(lr) * Math.sin(23.4397 * RAD));
  const cosW = (Math.sin(-0.833 * RAD) - Math.sin(place.lat * RAD) * Math.sin(decl)) / (Math.cos(place.lat * RAD) * Math.cos(decl));
  if (cosW < -1 || cosW > 1) return atMin(day, 360, place.tz);
  const rise = transit - Math.acos(cosW) / (2 * Math.PI);
  return Math.round((rise - 2440587.5) * 86400000);
}

/** Tithi 1..30 at a moment, in ms. The injectable form of `tithiAt`. */
export type TithiFn = (at: Ms) => number;

export const tithiAtMs: TithiFn = (at) => tithiAt(new Date(at));
