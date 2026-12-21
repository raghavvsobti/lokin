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

/* ---------- friends on the map ---------- */

/** What the places store caches for one geocoded city. */
export type Geo = Record<string, Spot>;

/** Cache key for one person's city. A new city or a rename of the city gives a new key, so it geocodes again. */
export const geoKey = (personId: string, city: string): string => `${personId}|${city.trim().toLowerCase().replace(/\s+/g, ' ')}`;

type CityPerson = { id: string; city?: string | null; deletedAt?: unknown };

/** People with a city that has no cached position yet, in list order. Deleted people and blank cities are skipped. */
export function needsGeocode<P extends CityPerson>(people: readonly P[], cache: Geo, tried: ReadonlySet<string> = new Set()): { id: string; city: string; key: string }[] {
  const out: { id: string; city: string; key: string }[] = [];
  for (const p of people) {
    const city = p.city?.trim();
    if (!city || (p.deletedAt != null && p.deletedAt !== null)) continue;
    const key = geoKey(p.id, city);
    if (!cache[key] && !tried.has(key)) out.push({ id: p.id, city, key });
  }
  return out;
}

/** The first word of a name: the label under a bubble. */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? '';

/**
 * Pixel offsets that fan `n` bubbles of `size` px around one point so none overlap. One bubble
 * stays put. The first goes straight up, then clockwise. Pixels, not degrees, so the ring
 * looks the same at every zoom.
 */
export function fanOffsets(n: number, size = 56): [number, number][] {
  if (n <= 1) return [[0, 0]];
  const r = Math.max(size * 0.7, (size + 6) / (2 * Math.sin(Math.PI / n)));
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [Math.round(r * Math.cos(a) * 10) / 10, Math.round(r * Math.sin(a) * 10) / 10] as [number, number];
  });
}

export type Pin = Spot & { id: string };

/** Offset for every pin: pins that share a place (about 100 m) fan out, lone pins get [0, 0]. */
export function fanOut(pins: readonly Pin[], size = 56): Record<string, [number, number]> {
  const groups = new Map<string, Pin[]>();
  for (const p of pins) {
    const k = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const out: Record<string, [number, number]> = {};
  for (const list of groups.values()) {
    const sorted = [...list].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const offs = fanOffsets(sorted.length, size);
    sorted.forEach((p, i) => { out[p.id] = offs[i]!; });
  }
  return out;
}

/** People who share a place (about 100 m), together. The order of the list is kept, so the first of a group leads it. */
export function groupPins<T extends Pin>(pins: readonly T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const p of pins) {
    const k = `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`;
    const g = groups.get(k);
    if (g) g.push(p);
    else groups.set(k, [p]);
  }
  return [...groups.values()];
}

/** The name under a shared bubble: `Rohan`, `Rohan & Raghav`, `Rohan & 10 more`. */
export function groupLabel(names: readonly string[]): string {
  const first = names.map(firstName);
  if (first.length <= 1) return first[0] ?? '';
  if (first.length === 2) return `${first[0]} & ${first[1]}`;
  return `${first[0]} & ${first.length - 1} more`;
}

/** west, south, east, north: the order MapLibre wants. */
export type Bounds = [number, number, number, number];
export type FitTarget = { kind: 'none' } | { kind: 'point'; at: Spot } | { kind: 'bounds'; bounds: Bounds };

/** Where the camera should go to show every spot. One spot is a point to fly to, no spots is nothing. Does not handle the date line. */
export function fitTarget(spots: readonly Spot[]): FitTarget {
  if (!spots.length) return { kind: 'none' };
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const p of spots) { w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat); }
  // Spots within about 100 m of each other are one point.
  if (e - w < 0.001 && n - s < 0.001) return { kind: 'point', at: { lat: (n + s) / 2, lng: (e + w) / 2 } };
  return { kind: 'bounds', bounds: [w, s, e, n] };
}

/** The lines on a friend's card. Honest: the city is one you saved for them, not where they are. */
export function friendLines(name: string, city: string, daysSince: number | null): { title: string; where: string; last: string; honest: string } {
  const last = daysSince == null ? 'No call logged yet' : daysSince <= 0 ? 'Last spoke today' : daysSince === 1 ? 'Last spoke yesterday' : `Last spoke ${daysSince} days ago`;
  return { title: name, where: city, last, honest: `Pinned in ${city} because you saved it. Not their live spot.` };
}

/** Stagger for bubble number `i` springing in, capped so a big squad does not wait. */
export const popDelay = (i: number): number => Math.min(i, 8) * 70;

const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/**
 * People whose name matches what was typed in the map's search bar: every typed word starts a
 * word of the name or the call-as name. Accents and case do not matter. Names that start with
 * the text come first, then A to Z. At most `max`.
 */
export function findPeople<P extends { name: string; callAs?: string | null }>(people: readonly P[], text: string, max = 5): P[] {
  const q = fold(text);
  if (!q) return [];
  const words = q.split(/\s+/);
  const hits: { p: P; rank: number; key: string }[] = [];
  for (const p of people) {
    const key = fold(p.name);
    const parts = `${key} ${fold(p.callAs ?? '')}`.split(/\s+/).filter(Boolean);
    if (!words.every((w) => parts.some((x) => x.startsWith(w)))) continue;
    hits.push({ p, rank: key.startsWith(q) ? 0 : 1, key });
  }
  return hits.sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)).slice(0, max).map((h) => h.p);
}

/**
 * The spot to aim the camera at so that `s` shows `px` above the middle of the map, clear of a
 * card that covers the lower part. `pitch` is how far the map leans back, in degrees: a leaning
 * map shows more ground per px toward the top.
 */
export function aimAbove(s: Spot, zoom: number, px: number, pitch = 0): Spot {
  const metresPerPx = (78271.517 * Math.cos(rad(s.lat))) / 2 ** zoom;
  const ground = (px * metresPerPx) / Math.max(0.4, Math.cos(rad(pitch)));
  return { lat: s.lat - ground / 111_320, lng: s.lng };
}
