import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';

import { DIVE_AT, fitGlobe, FLAT_MIN, flatZoomFor, GLOBE_MIN, globeZoomFor, HEAT_MAX, heatUniform, homeZoom, lngDelta, pitchFor, project, radiusFor, RISE_AT, unitOf, wantsGlobe, wrapLng, zoomForRadius } from '../globe';
import { FIRST_LABEL, mapStyle } from '../map-style';

const DUBAI = { lat: 25.2, lng: 55.27 };
const DELHI = { lat: 28.61, lng: 77.21 };
const LONDON = { lat: 51.5, lng: -0.12 };
const NYC = { lat: 40.71, lng: -74 };

describe('GLOBE the drawn planet', () => {
  it('GLOBE-01 the spot you look at lands dead centre, facing you', () => {
    const p = project(DUBAI.lat, DUBAI.lng, DUBAI.lat, DUBAI.lng, 200);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.y).toBeCloseTo(0, 6);
    expect(p.depth).toBeCloseTo(1, 6);
  });

  it('GLOBE-02 east is right, north is up, and the far side has negative depth', () => {
    expect(project(0, 10, 0, 0, 100).x).toBeGreaterThan(0);
    expect(project(10, 0, 0, 0, 100).y).toBeLessThan(0);
    expect(project(0, 90, 0, 0, 100).x).toBeCloseTo(100, 6);
    expect(project(0, 180, 0, 0, 100).depth).toBeCloseTo(-1, 6);
    expect(project(-DUBAI.lat, DUBAI.lng + 180, DUBAI.lat, DUBAI.lng, 100).depth).toBeCloseTo(-1, 6);
  });

  it('GLOBE-03 nothing is drawn outside the ball', () => {
    for (const s of [DUBAI, DELHI, LONDON, NYC]) {
      const p = project(s.lat, s.lng, 10, 40, 150);
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(150 + 1e-6);
    }
  });

  it('GLOBE-04 one zoom in doubles the ball, and radius and zoom undo each other', () => {
    expect(radiusFor(2)).toBeCloseTo(radiusFor(1) * 2, 6);
    expect(zoomForRadius(radiusFor(1.7))).toBeCloseTo(1.7, 6);
  });

  it('GLOBE-05 the whole planet fits the box with room to spare', () => {
    const z = homeZoom(400, 480);
    expect(radiusFor(z) * 2).toBeLessThan(400);
    expect(radiusFor(z) * 2).toBeGreaterThan(200);
    expect(homeZoom(10, 10)).toBeGreaterThanOrEqual(GLOBE_MIN);
  });

  it('GLOBE-06 the handover keeps the ground the same size, and there and back is the same zoom', () => {
    expect(flatZoomFor(3, 0)).toBeCloseTo(3, 6);
    expect(flatZoomFor(3, 60)).toBeCloseTo(2, 6);
    expect(globeZoomFor(flatZoomFor(2.4, DUBAI.lat), DUBAI.lat)).toBeCloseTo(2.4, 6);
  });

  it('GLOBE-07 the planet and the streets cannot fight over the same zoom', () => {
    // A dive lands above the zoom that would bring the planet straight back.
    expect(Math.max(RISE_AT + 0.2, flatZoomFor(DIVE_AT, 0))).toBeGreaterThan(RISE_AT);
    expect(RISE_AT).toBeGreaterThan(FLAT_MIN);
    expect(DIVE_AT).toBeGreaterThan(GLOBE_MIN);
  });

  it('GLOBE-08 longitudes wrap, and a turn takes the short way round', () => {
    expect(wrapLng(190)).toBeCloseTo(-170, 6);
    expect(wrapLng(-540)).toBeCloseTo(-180, 6);
    expect(lngDelta(170, -170)).toBeCloseTo(20, 6);
    expect(lngDelta(-170, 170)).toBeCloseTo(-20, 6);
    expect(lngDelta(370, 20)).toBeCloseTo(10, 6);
  });

  it('GLOBE-09 fitting people looks at their middle with all of them on the near side', () => {
    const view = fitGlobe([DUBAI, DELHI, LONDON], 400, 480)!;
    expect(view.lng).toBeGreaterThan(LONDON.lng);
    expect(view.lng).toBeLessThan(DELHI.lng);
    for (const s of [DUBAI, DELHI, LONDON]) {
      const p = project(s.lat, s.lng, view.lat, view.lng, radiusFor(view.zoom));
      expect(p.depth).toBeGreaterThan(0.3);
      expect(Math.abs(p.x)).toBeLessThan(200);
      expect(Math.abs(p.y)).toBeLessThan(240);
    }
    expect(view.zoom).toBeLessThan(DIVE_AT);
  });

  it('GLOBE-10 people on opposite sides get the whole planet, and nobody gets nothing', () => {
    expect(fitGlobe([], 400, 480)).toBeNull();
    const view = fitGlobe([DUBAI, { lat: -DUBAI.lat, lng: DUBAI.lng - 180 }], 400, 480)!;
    expect(view.zoom).toBeCloseTo(homeZoom(400, 480), 6);
    const one = fitGlobe([NYC], 400, 480)!;
    expect(one.lat).toBeCloseTo(NYC.lat, 4);
    expect(one.lng).toBeCloseTo(NYC.lng, 4);
  });

  it('GLOBE-11 a box across continents goes to the globe, a city stays on the streets', () => {
    expect(wantsGlobe([-74, 25, 77, 51])).toBe(true);
    expect(wantsGlobe([55.1, 25.0, 55.4, 25.3])).toBe(false);
  });

  it('GLOBE-12 warm spots: people in one place share a spot that glows harder', () => {
    const { list, n } = heatUniform([DUBAI, { lat: 25.3, lng: 55.3 }, { lat: 25.1, lng: 55.2 }, LONDON]);
    expect(n).toBe(2);
    expect(list).toHaveLength(HEAT_MAX * 3);
    const w = (i: number) => Math.hypot(list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!);
    expect(w(0)).toBeGreaterThan(w(1));
    const u = unitOf(DUBAI);
    expect((list[0]! * u[0] + list[1]! * u[1] + list[2]! * u[2]) / w(0)).toBeGreaterThan(0.999);
    expect(w(2)).toBe(0);
  });

  it('GLOBE-13 no more warm spots than the shader has room for', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ lat: (i % 9) * 8 - 30, lng: i * 9 - 170 }));
    expect(heatUniform(many).n).toBe(HEAT_MAX);
    expect(heatUniform(many).list).toHaveLength(HEAT_MAX * 3);
  });

  it('GLOBE-14 the street map lies flat from far out and leans among buildings', () => {
    expect(pitchFor(5)).toBe(0);
    expect(pitchFor(12)).toBe(0);
    expect(pitchFor(14)).toBeGreaterThan(30);
    expect(pitchFor(19)).toBe(60);
  });
});

describe('MAPSTYLE Betterish map style', () => {
  it.each(['night', 'day'] as const)('MAPSTYLE-01 the %s style is a valid MapLibre style', (look) => {
    expect(validateStyleMin(mapStyle(look))).toEqual([]);
    expect(validateStyleMin(mapStyle(look, { globe: true }))).toEqual([]);
  });

  it('MAPSTYLE-02 buildings stand up in 3D and the glow has a label layer to sit under', () => {
    const style = mapStyle('night');
    expect(style.layers.some((l) => l.type === 'fill-extrusion')).toBe(true);
    expect(style.layers.some((l) => l.id === FIRST_LABEL)).toBe(true);
    const ids = style.layers.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('MAPSTYLE-03 only the web style asks for a globe: the phone engine cannot draw one', () => {
    expect(mapStyle('day').projection).toBeUndefined();
    expect(mapStyle('day', { globe: true }).projection).toEqual({ type: 'globe' });
  });
});
