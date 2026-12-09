/**
 * Tithi (lunar day) from the sun and moon positions, using low-precision
 * formulas (about 0.3 degrees for the moon). A tithi is 12 degrees of moon-sun
 * elongation, so the result can be a few minutes off at a tithi boundary.
 * That is why every computed fast date is shown for the user to confirm.
 */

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

/** Tithi at local sunrise (taken as 6:00 am) on a calendar day. This is the tithi the day is named after. */
export function tithiOfDay(year: number, month: number, day: number) {
  return tithiAt(new Date(year, month, day, 6, 0, 0));
}

/** Tithi at moonrise on a full-moon evening (taken as 6:00 pm). Purnima fasts follow the evening tithi. */
export function tithiOfEvening(year: number, month: number, day: number) {
  return tithiAt(new Date(year, month, day, 18, 0, 0));
}
