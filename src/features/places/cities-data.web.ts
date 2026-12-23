import type { CityData } from './cities-data';

export type { CityData };

/**
 * On the web the city list is over half of the first download and three screens use it.
 * So it is its own file, fetched the first time a city is asked for. Until it lands,
 * `citiesNow` is null and lookups find nothing: callers wait with `whenCities` or `useCities`.
 */
let data: CityData | null = null;
let pending: Promise<CityData> | null = null;

export const citiesNow = (): CityData | null => data;
export function citiesLoad(): Promise<CityData> {
  pending ??= import('./cities.json').then((m) => {
    data = ((m as { default?: CityData }).default ?? m) as CityData;
    return data;
  });
  // A failed fetch (offline) is tried again on the next ask.
  pending.catch(() => { pending = null; });
  return pending;
}
