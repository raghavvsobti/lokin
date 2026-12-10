import data from './zones.json';

/** One IANA zone with a city name and coordinates (from the tz database `zone.tab`). */
export type Zone = { tz: string; city: string; lat: number; lng: number; aka?: string[] };

/** About 400 zones, one per tz database entry. Bundled, so search works offline. */
export const ZONES: readonly Zone[] = data as Zone[];

const norm = (s: string) => s.trim().toLowerCase().replace(/[_\s]+/g, ' ');

/** The zone for an IANA id, or null. */
export function zoneOf(tz: string | null | undefined): Zone | null {
  return tz ? (ZONES.find((z) => z.tz === tz) ?? null) : null;
}

/** The zone whose city, alias or id equals the text exactly (any case), or null. */
export function zoneByName(text: string): Zone | null {
  const q = norm(text);
  if (!q) return null;
  return ZONES.find((z) => norm(z.city) === q || norm(z.tz) === q || z.aka?.some((a) => norm(a) === q)) ?? null;
}

/** Zones matching a search, best matches (name starts with the text) first. At most `limit`. */
export function findZones(text: string, limit = 8): Zone[] {
  const q = norm(text);
  if (!q) return [];
  const score = (z: Zone): number => {
    const names = [z.city, z.tz.replace(/_/g, ' '), ...(z.aka ?? [])].map(norm);
    if (names.some((n) => n === q)) return 0;
    if (names.some((n) => n.startsWith(q))) return 1;
    if (names.some((n) => n.includes(q))) return 2;
    return 3;
  };
  return ZONES.map((z) => ({ z, s: score(z) })).filter((x) => x.s < 3).sort((a, b) => a.s - b.s || a.z.city.localeCompare(b.z.city)).slice(0, limit).map((x) => x.z);
}

/** The city name to show for a zone, or the last part of its id. */
export function cityOfZone(tz: string): string {
  return zoneOf(tz)?.city ?? tz.split('/').pop()?.replace(/_/g, ' ') ?? tz;
}
