import * as Location from 'expo-location';

import { cityOf, whenCities } from './cities';
import { addressLine, type Spot } from './logic';

export type Fix = Spot & { accuracy: number | null };
export type Asked = 'granted' | 'denied' | 'blocked';

const fixOf = (p: Location.LocationObject): Fix => ({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy ?? null });

/** Ask for the location permission. Only ever called from a tap. */
export async function askLocation(): Promise<Asked> {
  try {
    const r = await Location.requestForegroundPermissionsAsync();
    return r?.granted ? 'granted' : r?.canAskAgain === false ? 'blocked' : 'denied';
  } catch {
    return 'denied';
  }
}

/** A quick first fix: the last known spot when the phone has one, else a fresh reading. */
export async function firstFix(): Promise<Fix | null> {
  try {
    const last = await Location.getLastKnownPositionAsync();
    if (last) return fixOf(last);
    const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return cur ? fixOf(cur) : null;
  } catch {
    return null;
  }
}

/** Follow the phone while the map is open. Returns the stop function. */
export async function watchFix(onFix: (f: Fix) => void): Promise<() => void> {
  try {
    const sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 3 }, (p) => onFix(fixOf(p)));
    return () => sub?.remove();
  } catch {
    return () => undefined;
  }
}

/** The address of a spot from the phone's own geocoder. `Dropped pin` when it has none. */
export async function addressOf(s: Spot): Promise<string> {
  try {
    const r = await Location.reverseGeocodeAsync({ latitude: s.lat, longitude: s.lng });
    return addressLine(r?.[0] ?? null);
  } catch {
    return addressLine(null);
  }
}

/**
 * Where typed text is, or null. A city or town name is found in the bundled list first: instant,
 * offline and the same on every phone. Anything else (a street, a cafe, a tiny village) goes to
 * the phone's own geocoder.
 */
export async function findPlace(text: string): Promise<Spot | null> {
  const q = text.trim();
  if (!q) return null;
  await whenCities().catch(() => undefined);
  const city = cityOf(q);
  if (city) return { lat: city.lat, lng: city.lng };
  try {
    const r = await Location.geocodeAsync(q);
    return r?.[0] ? { lat: r[0].latitude, lng: r[0].longitude } : null;
  } catch {
    return null;
  }
}
