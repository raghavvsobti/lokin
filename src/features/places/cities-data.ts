/** The bundled city list, as stored. See `cities.ts` for what the fields hold. */
export type CityData = { tz: string[]; countries: Record<string, string>; rows: string; aka: string };

/**
 * The list, at once. In the phone app it ships inside the app, so it is always there.
 * The web copy of this file (`cities-data.web.ts`) fetches it on first use instead.
 */
export const citiesNow = (): CityData | null => require('./cities.json') as CityData;
export const citiesLoad = (): Promise<CityData> => Promise.resolve(require('./cities.json') as CityData);
