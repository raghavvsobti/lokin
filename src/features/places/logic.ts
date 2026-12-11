/** A point on the map. */
export type Spot = { lat: number; lng: number };
export type SavedLike = Spot & { id: string; label: string };
/** The parts expo-location gives back for a spot. All optional. */
export type AddressParts = { name?: string | null; street?: string | null; district?: string | null; city?: string | null };

const R = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceM(a: Spot, b: Spot): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** `350 m away`, `1.2 km away`, `19 km away`. Under 25 m it is `Right here`. */
export function distanceText(m: number): string {
  if (m < 25) return 'Right here';
  if (m < 1000) return `${Math.round(m / 10) * 10} m away`;
  const km = m / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

/** One short line for a spot: house and street (or the place name), then the area. */
export function addressLine(p: AddressParts | null | undefined): string {
  if (!p) return 'Dropped pin';
  const name = p.name?.trim() || '';
  const street = p.street?.trim() || '';
  const first = street ? (name && name !== street && /^\d/.test(name) ? `${name} ${street}` : street) : name;
  const area = p.district?.trim() || p.city?.trim() || '';
  const parts = [first, area].filter((x, i, all) => x && all.indexOf(x) === i);
  return parts.length ? parts.join(', ') : 'Dropped pin';
}

const f5 = (n: number) => n.toFixed(5);

/** A link that opens the spot in whatever maps app the other person has. */
export const mapsUrl = (s: Spot): string => `https://www.google.com/maps/search/?api=1&query=${f5(s.lat)},${f5(s.lng)}`;
export const shareText = (label: string, s: Spot): string => `${label}\n${mapsUrl(s)}`;

/** The saved place the pin sits on (within `within` metres), or null. */
export function nearestSaved<T extends SavedLike>(saved: readonly T[], at: Spot, within = 60): T | null {
  let best: T | null = null;
  let bestD = within;
  for (const p of saved) {
    const d = distanceM(p, at);
    if (d <= bestD) { best = p; bestD = d; }
  }
  return best;
}

/** One animation step from `from` toward `to`, covering `k` (0..1) of the gap. Snaps when under about 10 cm. */
export function stepToward(from: Spot, to: Spot, k: number): Spot {
  if (Math.abs(to.lat - from.lat) < 1e-6 && Math.abs(to.lng - from.lng) < 1e-6) return to;
  return { lat: from.lat + (to.lat - from.lat) * k, lng: from.lng + (to.lng - from.lng) * k };
}

/** Camera zoom for a GPS fix of the given accuracy in metres. */
export function zoomFor(accuracy: number | null | undefined): number {
  if (accuracy == null) return 15;
  if (accuracy <= 30) return 16.5;
  if (accuracy <= 300) return 15;
  return 12.5;
}
