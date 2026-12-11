import { addressLine, distanceM, distanceText, mapsUrl, nearestSaved, shareText, stepToward, zoomFor } from '../logic';

const DUBAI = { lat: 25.2048, lng: 55.2708 };
const MARINA = { lat: 25.0805, lng: 55.1403 };

describe('places logic', () => {
  it('SQUAD-Map-40 distance between two spots is the great-circle distance in metres', () => {
    expect(distanceM(DUBAI, DUBAI)).toBe(0);
    const d = distanceM(DUBAI, MARINA);
    expect(d).toBeGreaterThan(18_500);
    expect(d).toBeLessThan(19_500);
  });
  it('SQUAD-Map-41 distance reads in metres under 1 km and in km above', () => {
    expect(distanceText(0)).toBe('Right here');
    expect(distanceText(24)).toBe('Right here');
    expect(distanceText(349)).toBe('350 m away');
    expect(distanceText(1249)).toBe('1.2 km away');
    expect(distanceText(18_900)).toBe('19 km away');
  });
  it('SQUAD-Map-42 the address line uses the street, then the area, and never repeats a part', () => {
    expect(addressLine({ name: '12', street: 'Al Wasl Road', district: 'Jumeirah', city: 'Dubai' })).toBe('12 Al Wasl Road, Jumeirah');
    expect(addressLine({ name: 'Dubai Mall', street: null, district: 'Downtown', city: 'Dubai' })).toBe('Dubai Mall, Downtown');
    expect(addressLine({ name: 'Dubai', street: null, district: null, city: 'Dubai' })).toBe('Dubai');
    expect(addressLine(null)).toBe('Dropped pin');
    expect(addressLine({})).toBe('Dropped pin');
  });
  it('SQUAD-Map-43 the share text carries the label and a link any maps app opens', () => {
    expect(mapsUrl(DUBAI)).toBe('https://www.google.com/maps/search/?api=1&query=25.20480,55.27080');
    expect(shareText('Home', DUBAI)).toBe('Home\nhttps://www.google.com/maps/search/?api=1&query=25.20480,55.27080');
  });
  it('SQUAD-Map-44 the nearest saved place within 60 m names the pin', () => {
    const saved = [{ id: 'h', label: 'Home', lat: DUBAI.lat, lng: DUBAI.lng }, { id: 'w', label: 'Work', lat: MARINA.lat, lng: MARINA.lng }];
    expect(nearestSaved(saved, { lat: DUBAI.lat + 0.0002, lng: DUBAI.lng })?.label).toBe('Home');
    expect(nearestSaved(saved, { lat: 25.15, lng: 55.2 })).toBeNull();
    expect(nearestSaved([], DUBAI)).toBeNull();
  });
  it('SQUAD-Map-45 the dot glides: each step covers part of the gap and snaps when close', () => {
    const half = stepToward(DUBAI, MARINA, 0.5);
    expect(half.lat).toBeCloseTo((DUBAI.lat + MARINA.lat) / 2, 5);
    expect(stepToward(DUBAI, { lat: DUBAI.lat + 0.0000001, lng: DUBAI.lng }, 0.2)).toEqual({ lat: DUBAI.lat + 0.0000001, lng: DUBAI.lng });
  });
  it('SQUAD-Map-46 zoom is street level for a sharp fix and wider for a rough one', () => {
    expect(zoomFor(10)).toBe(16.5);
    expect(zoomFor(120)).toBe(15);
    expect(zoomFor(2000)).toBe(12.5);
    expect(zoomFor(null)).toBe(15);
  });
});
