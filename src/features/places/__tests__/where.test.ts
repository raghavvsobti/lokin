import { arcAt, arcBetween, arcLines, projectAt, project } from '../globe';
import { geoKey } from '../logic';
import { bunches, bunchFace, bunchRadius, BUNCH_MAX, countryOfPhone, honeycomb, placeLine, placeOf, pxApart, zoomStep, type Folk } from '../where';

const folk = (id: string, lat: number, lng: number, how: Folk['how'] = 'city', city = id): Folk => ({ id, name: id, city, how, lat, lng });
const DUBAI = { lat: 25.2, lng: 55.27 }, LONDON = { lat: 51.5, lng: -0.12 };

describe('Everyone on the map', () => {
  it('SQUAD-Where-01 a saved city wins, then the time zone, then the phone number, then your own zone', () => {
    const p = { id: 'a', city: 'Dubai', tz: 'Asia/Tokyo', phone: '+919812345678' };
    expect(placeOf(p, { [geoKey('a', 'Dubai')]: DUBAI }, 'Europe/London')).toEqual({ ...DUBAI, how: 'city', place: 'Dubai' });
    expect(placeOf(p, {}, 'Europe/London')).toMatchObject({ how: 'zone', place: 'Tokyo' });
    expect(placeLine(placeOf({ ...p, tz: undefined }, {}, 'Europe/London'))).toBe('Somewhere in India, a guess');
    expect(placeOf({ id: 'a' }, {}, 'Europe/London')).toMatchObject({ how: 'none', place: 'London' });
    expect(placeOf({ id: 'a' }, {}, 'Not/AZone')).toMatchObject({ how: 'none' });
  });

  it('SQUAD-Where-02 the longest calling code decides, and a number without one says nothing', () => {
    expect(countryOfPhone('+971 50 123 4567')).toBe('AE');
    expect(countryOfPhone('0044 7700 900123')).toBe('GB');
    expect(countryOfPhone('98123 45678')).toBeNull();
    expect(countryOfPhone(undefined)).toBeNull();
  });

  it('SQUAD-Where-03 in a bunch of any size no face covers another', () => {
    for (let n = 2; n <= BUNCH_MAX; n++) {
      const s = honeycomb(n);
      expect(s).toHaveLength(n);
      for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) expect(Math.hypot(s[i]![0] - s[j]![0], s[i]![1] - s[j]![1])).toBeGreaterThan(0.999);
      expect(bunchRadius(n)).toBeGreaterThan(bunchFace(n) / 2);
    }
    expect(bunchRadius(500)).toBe(bunchRadius(BUNCH_MAX));
    expect(bunchRadius(BUNCH_MAX) * 2).toBeLessThan(230);
  });

  it('SQUAD-Where-04 at every zoom everyone is in exactly one bunch and no two bunches overlap', () => {
    const all = Array.from({ length: 60 }, (_, i) => folk(`p${i}`, ((i * 37) % 110) - 45, ((i * 71) % 340) - 170, i % 4 ? 'city' : 'phone'));
    for (const zoom of [1, 2.5, 5, 9]) {
      const b = bunches(all, zoom);
      expect(b.flatMap((x) => x.folk.map((f) => f.id)).sort()).toEqual(all.map((f) => f.id).sort());
      for (const x of b) for (const y of b) if (x !== y) expect(pxApart(x.lead, y.lead, zoom)).toBeGreaterThanOrEqual((bunchRadius(x.folk.length) + bunchRadius(y.folk.length)) * 0.85);
      // Someone with a city leads whenever there is one.
      for (const x of b) if (x.folk.some((f) => f.how === 'city')) expect(x.lead.how).toBe('city');
    }
    expect(bunches(all, 9).length).toBeGreaterThan(bunches(all, 1).length);
    expect([zoomStep(1.2), zoomStep(1.3)]).toEqual([1, 1.5]);
  });

  it('SQUAD-Where-05 a line starts and ends on the ground, flies over it, and hides behind the planet', () => {
    const arc = arcBetween(DUBAI, LONDON);
    const size = (p: number[]) => Math.hypot(...p);
    expect(size(arcAt(arc, 0))).toBeCloseTo(1);
    expect(size(arcAt(arc, 1))).toBeCloseTo(1);
    expect(size(arcAt(arc, 0.5))).toBeGreaterThan(1.05);
    const end = projectAt(arcAt(arc, 1), 20, 30, 200), pin = project(LONDON.lat, LONDON.lng, 20, 30, 200);
    expect([end.x, end.y]).toEqual([expect.closeTo(pin.x), expect.closeTo(pin.y)]);
    expect(end.seen).toBe(true);
    expect(projectAt(arcAt(arc, 0), -20, -140, 200).seen).toBe(false);
  });

  it('SQUAD-Where-06 a line over the date line never jumps back round the world', () => {
    const [line] = arcLines([arcBetween({ lat: 35, lng: 139 }, { lat: 37, lng: -122 })]).features;
    const c = (line!.geometry as GeoJSON.LineString).coordinates;
    for (let i = 1; i < c.length; i++) expect(Math.abs(c[i]![0]! - c[i - 1]![0]!)).toBeLessThan(20);
  });
});
