import { useEffect, useState } from 'react';

import { citiesLoad, citiesNow, type CityData } from './cities-data';
import type { Spot } from './logic';

/**
 * Every city and town of the world with 10,000 people or more, and every Indian and Emirati place
 * with 1,000 or more: about 47,000, with where each is and its time zone, plus the other names
 * big cities go by (Bombay, Bangalore, Gurgaon). Bundled, so typing "Chandigarh" works with no
 * internet and no outside lookup. From GeoNames (CC BY 4.0), biggest first.
 */
export type City = Spot & { name: string; cc: string; country: string; tz: string };

type Data = CityData;
type Index = { data: Data; rows: string[]; keys: string[]; byKey: Map<string, number[]>; aka: Map<string, number> };

/** Lower case, no accents, anything that is not a letter or digit becomes one space. */
export const foldCity = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Short names people type, and regions people name as if they were a city (Goa, Bali). Each maps to a name in the list and wins over a small place that really has that name. */
const ALIASES: Record<string, string> = { simla: 'shimla', nyc: 'new york city', 'new york': 'new york city', la: 'los angeles', sf: 'san francisco', derabassi: 'dera bassi', 'washington dc': 'washington', goa: 'panjim', panaji: 'panjim', bali: 'denpasar', kashmir: 'srinagar' };
/** Country names people type that are not the formal one. */
const COUNTRY_AKA: Record<string, string> = { uae: 'AE', usa: 'US', us: 'US', america: 'US', uk: 'GB', england: 'GB', britain: 'GB', ksa: 'SA', korea: 'KR', russia: 'RU' };

let index: Index | null = null;
/**
 * Built the first time a city is asked for: the list is big, and most screens never need it.
 * Null only on the web, while the list is still on its way: asking starts the fetch.
 */
function load(): Index | null {
  if (index) return index;
  const data = citiesNow();
  if (!data) {
    void whenCities().catch(() => undefined);
    return null;
  }
  const rows = data.rows.split('\n');
  const keys = rows.map((r) => foldCity(r.slice(0, r.indexOf('|'))));
  const byKey = new Map<string, number[]>();
  keys.forEach((k, i) => {
    const at = byKey.get(k);
    if (at) at.push(i);
    else byKey.set(k, [i]);
  });
  const aka = new Map<string, number>();
  for (const line of data.aka.split('\n')) { const cut = line.lastIndexOf('|'); if (cut > 0) aka.set(line.slice(0, cut), Number(line.slice(cut + 1))); }
  index = { data, rows, keys, byKey, aka };
  return index;
}

/** Resolves once lookups work. At once in the phone app, after one fetch on the web. */
export function whenCities(): Promise<void> {
  return citiesLoad().then(() => undefined);
}

/** True once lookups work. A screen that looks cities up reads this, so it draws again when the list lands. */
export function useCities(): boolean {
  const [ready, setReady] = useState(() => citiesNow() !== null);
  useEffect(() => {
    if (ready) return;
    let on = true;
    whenCities().then(() => { if (on) setReady(true); }).catch(() => undefined);
    return () => { on = false; };
  }, [ready]);
  return ready;
}

function cityAt(ix: Index, i: number): City {
  const [name, cc, lat, lng, tz] = ix.rows[i]!.split('|') as [string, string, string, string, string];
  return { name, cc, country: ix.data.countries[cc] ?? cc, lat: Number(lat), lng: Number(lng), tz: ix.data.tz[Number(tz)] ?? '' };
}

/** The country code a typed hint means (`India`, `in`, `UAE`), or null. */
function countryOf(ix: Index, hint: string): string | null {
  const h = foldCity(hint);
  if (!h) return null;
  if (COUNTRY_AKA[h]) return COUNTRY_AKA[h]!;
  for (const [cc, name] of Object.entries(ix.data.countries)) if (cc.toLowerCase() === h || foldCity(name) === h) return cc;
  return null;
}

/**
 * The city typed text names, or null. `Chandigarh`, `chandigarh `, `Chandigarh, India` and
 * `Hyderabad, Pakistan` all work. When several places share a name the biggest wins, unless a
 * country after the comma says otherwise. A state or anything else after the comma is ignored.
 */
export function cityOf(text: string): City | null {
  const [first = '', ...rest] = text.split(',');
  const typed = foldCity(first);
  if (!typed) return null;
  const ix = load();
  if (!ix) return null;
  // The place's own name, or a short name. Another name a big city goes by (Bombay, Calcutta) wins
  // only over a far smaller place: the list is biggest first, so the lower row is the bigger place.
  const own = ix.byKey.get(ALIASES[typed] ?? typed);
  const other = ix.aka.get(typed);
  const at = other !== undefined && (!own?.length || other < own[0]!) ? [other, ...(own ?? [])] : own;
  if (!at?.length) return null;
  const cc = rest.length ? countryOf(ix, rest[rest.length - 1]!) : null;
  const pick = cc ? at.find((i) => ix.rows[i]!.split('|')[1] === cc) : undefined;
  return cityAt(ix, pick ?? at[0]!);
}

/** Cities whose name starts with the text, biggest first. For a list to pick from as you type. */
export function findCities(text: string, limit = 6): City[] {
  const q = foldCity(text.split(',')[0] ?? '');
  if (q.length < 2) return [];
  const ix = load();
  if (!ix) return [];
  const out: City[] = [];
  // Typed an old name in full (Bombay): its city leads the list.
  const lead = ix.byKey.get(ALIASES[q] ?? '')?.[0] ?? ix.aka.get(q);
  if (lead !== undefined) out.push(cityAt(ix, lead));
  for (let i = 0; i < ix.keys.length && out.length < limit; i++) {
    if (i !== lead && ix.keys[i]!.startsWith(q)) out.push(cityAt(ix, i));
  }
  return out;
}

/**
 * What to keep as a person's city once one is picked from the list: its name, with the country
 * added only when a bigger place shares the name, so `cityOf` finds the same one again.
 */
export function cityText(c: City): string {
  const top = cityOf(c.name);
  return top && top.cc === c.cc && top.lat === c.lat && top.lng === c.lng ? c.name : `${c.name}, ${c.country}`;
}
