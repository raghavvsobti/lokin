import { addressLine, aimAbove, distanceM, distanceText, fanOffsets, fanOut, firstName, fitTarget, friendLines, findPeople, geoKey, groupLabel, groupPins, mapsUrl, nearestSaved, needsGeocode, popDelay, shareText, stepToward, zoomFor } from '../logic';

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

  it('SQUAD-Map-60 the cache key is per person and per city, ignoring case and spacing', () => {
    expect(geoKey('p1', ' Dubai ')).toBe('p1|dubai');
    expect(geoKey('p1', 'New   York')).toBe('p1|new york');
    expect(geoKey('p2', 'Dubai')).not.toBe(geoKey('p1', 'Dubai'));
  });
  it('SQUAD-Map-61 only people with a city and no cached spot need a lookup, once', () => {
    const people = [{ id: 'a', city: 'Dubai' }, { id: 'b', city: ' ' }, { id: 'c' }, { id: 'd', city: 'Pune', deletedAt: 5 }, { id: 'e', city: 'Pune' }];
    expect(needsGeocode(people, {}).map((x) => x.id)).toEqual(['a', 'e']);
    expect(needsGeocode(people, { [geoKey('a', 'Dubai')]: DUBAI }).map((x) => x.id)).toEqual(['e']);
    expect(needsGeocode(people, {}, new Set([geoKey('e', 'Pune')])).map((x) => x.id)).toEqual(['a']);
    expect(needsGeocode([{ id: 'a', city: 'Abu Dhabi' }], { [geoKey('a', 'Dubai')]: DUBAI })).toHaveLength(1);
  });
  it('SQUAD-Map-62 a lone bubble stays put and a group fans into a ring with room between bubbles', () => {
    expect(fanOffsets(1)).toEqual([[0, 0]]);
    expect(fanOffsets(2)[0]![0]).toBeCloseTo(0, 5);
    expect(fanOffsets(2)[0]![1]).toBeLessThan(0);
    for (const n of [2, 3, 5, 8]) {
      const o = fanOffsets(n, 56);
      expect(o).toHaveLength(n);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(Math.hypot(o[i]![0] - o[j]![0], o[i]![1] - o[j]![1])).toBeGreaterThanOrEqual(56);
    }
  });
  it('SQUAD-Map-63 pins in the same city fan out and pins elsewhere do not', () => {
    const o = fanOut([{ id: 'b', ...DUBAI }, { id: 'a', ...DUBAI }, { id: 'c', ...MARINA }, { id: 'd', lat: DUBAI.lat + 0.00001, lng: DUBAI.lng }]);
    expect(o.c).toEqual([0, 0]);
    expect(new Set([o.a, o.b, o.d].map((x) => x!.join())).size).toBe(3);
    expect(fanOut([{ id: 'b', ...DUBAI }, { id: 'a', ...DUBAI }])).toEqual(fanOut([{ id: 'a', ...DUBAI }, { id: 'b', ...DUBAI }]));
  });
  it('SQUAD-Map-64 fit target is nothing, one point, or the box around everyone', () => {
    expect(fitTarget([])).toEqual({ kind: 'none' });
    expect(fitTarget([DUBAI])).toEqual({ kind: 'point', at: DUBAI });
    expect(fitTarget([DUBAI, { lat: DUBAI.lat + 0.0001, lng: DUBAI.lng }]).kind).toBe('point');
    expect(fitTarget([DUBAI, MARINA, { lat: 19.07, lng: 72.87 }])).toEqual({ kind: 'bounds', bounds: [55.1403, 19.07, 72.87, 25.2048] });
  });
  it('SQUAD-Map-65 the card says the city is one you saved, and when you last spoke', () => {
    expect(friendLines('Rohan Mehta', 'Dubai', 3)).toEqual({ title: 'Rohan Mehta', where: 'Dubai', last: 'Last spoke 3 days ago', honest: 'Pinned in Dubai because you saved it. Not their live spot.' });
    expect(friendLines('Nani', 'Pune', null).last).toBe('No call logged yet');
    expect(friendLines('Nani', 'Pune', 0).last).toBe('Last spoke today');
    expect(friendLines('Nani', 'Pune', 1).last).toBe('Last spoke yesterday');
    expect(firstName('Rohan Mehta')).toBe('Rohan');
    expect(firstName('  Asha ')).toBe('Asha');
  });
  it('SQUAD-Map-66 the spring-in stagger is capped', () => {
    expect(popDelay(0)).toBe(0);
    expect(popDelay(3)).toBe(210);
    expect(popDelay(40)).toBe(560);
  });
});

describe('PLACES shared bubbles', () => {
  it('PLACES-Group-01 the label is one name, two names, or a name and how many more', () => {
    expect(groupLabel(['Rohan Mehta'])).toBe('Rohan');
    expect(groupLabel(['Rohan Mehta', 'Raghav Sobti'])).toBe('Rohan & Raghav');
    expect(groupLabel(['Rohan Mehta', 'Raghav Sobti', 'Maya'])).toBe('Rohan & 2 more');
    expect(groupLabel(['Rohan', ...Array.from({ length: 10 }, (_, i) => `P${i}`)])).toBe('Rohan & 10 more');
    expect(groupLabel([])).toBe('');
  });

  it('PLACES-Group-02 people in one place group, in list order, and others stay alone', () => {
    const a = { id: 'a', lat: 25.2048, lng: 55.2708 };
    const b = { id: 'b', lat: 51.5, lng: -0.12 };
    const c = { id: 'c', lat: 25.2049, lng: 55.2707 };
    expect(groupPins([a, b, c]).map((g) => g.map((p) => p.id))).toEqual([['a', 'c'], ['b']]);
    expect(groupPins([])).toEqual([]);
  });
});

describe('PLACES people search', () => {
  const squad = [{ name: 'Rohan Mehta' }, { name: 'Raghav Sobti', callAs: 'Rags' }, { name: 'Zoë Mehta' }, { name: 'Arohan Das' }];
  it('PLACES-Find-01 every typed word starts a word of the name, in any case, accents or order', () => {
    expect(findPeople(squad, 'meh').map((p) => p.name)).toEqual(['Rohan Mehta', 'Zoë Mehta']);
    expect(findPeople(squad, 'ZOE').map((p) => p.name)).toEqual(['Zoë Mehta']);
    expect(findPeople(squad, 'mehta ro').map((p) => p.name)).toEqual(['Rohan Mehta']);
    expect(findPeople(squad, 'rags').map((p) => p.name)).toEqual(['Raghav Sobti']);
  });
  it('PLACES-Find-02 the middle of a word is no match, blank text finds nobody, and the list is capped', () => {
    expect(findPeople(squad, 'ohan')).toEqual([]);
    expect(findPeople(squad, '   ')).toEqual([]);
    expect(findPeople(Array.from({ length: 20 }, (_, i) => ({ name: `Sam ${i}` })), 'sam')).toHaveLength(5);
  });
  it('PLACES-Find-03 names that start with the text come first', () => {
    expect(findPeople([{ name: 'Anu Rao' }, { name: 'Rao Sahib' }], 'rao').map((p) => p.name)).toEqual(['Rao Sahib', 'Anu Rao']);
  });
});

describe('PLACES aiming above a card', () => {
  it('PLACES-Aim-01 the camera aims south of the spot, more so further out and when the map leans', () => {
    const at = { lat: 25.2, lng: 55.27 };
    const near = aimAbove(at, 15, 130);
    expect(near.lng).toBe(at.lng);
    expect(near.lat).toBeLessThan(at.lat);
    expect(at.lat - aimAbove(at, 14, 130).lat).toBeCloseTo((at.lat - near.lat) * 2, 6);
    expect(aimAbove(at, 15, 130, 57).lat).toBeLessThan(near.lat);
    expect(aimAbove(at, 15, 0)).toEqual(at);
  });
});
