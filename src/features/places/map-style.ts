import type { LayerSpecification, StyleSpecification } from '@maplibre/maplibre-gl-style-spec';

/**
 * The look of the street map: Betterish's own style over free OpenStreetMap vector tiles from
 * OpenFreeMap (no key, no bill). Night is a deep blue city with buildings standing up in 3D,
 * day is the same city in daylight. On the web the same style wraps round a globe.
 */

export type MapLook = 'night' | 'day';

type Palette = {
  /** Land and sea as seen from space. They fade to the street colours on the way down, so the globe and the streets join up. */
  farLand: string; farWater: string;
  land: string; water: string; waterLine: string; green: string; wood: string; sand: string; ice: string; built: string;
  road: string; roadBig: string; roadEdge: string; rail: string; runway: string; border: string;
  house: string; towerLow: string; towerMid: string; towerHigh: string;
  text: string; textSoft: string; halo: string; waterText: string;
  sky: string; horizon: string; fog: string; lightColor: string; lightIntensity: number;
};

export const MAP_LOOKS: Record<MapLook, Palette> = {
  night: {
    farLand: '#1c7c8c', farWater: '#070d22',
    land: '#1a2040', water: '#060914', waterLine: '#0a1026', green: '#1d3a3c', wood: '#19343a', sand: '#2a2c4c', ice: '#2b3566', built: '#1e2548',
    road: '#353e70', roadBig: '#4b579a', roadEdge: '#12172f', rail: '#2a3058', runway: '#333c6c', border: '#5562a8',
    house: '#2b3364', towerLow: '#2f3970', towerMid: '#4c5cb0', towerHigh: '#a9baff',
    text: '#eef1ff', textSoft: '#aab3e6', halo: '#0b0f24', waterText: '#5b6cb0',
    sky: '#05060f', horizon: '#1c2a66', fog: '#0c1130', lightColor: '#c8d3ff', lightIntensity: 0.62,
  },
  day: {
    farLand: '#63c27a', farWater: '#1d5fd0',
    land: '#eef2e4', water: '#8ed2f7', waterLine: '#7cc6ee', green: '#c4e8ae', wood: '#b2dda0', sand: '#f6ecc9', ice: '#ffffff', built: '#e9ebdf',
    road: '#ffffff', roadBig: '#ffe9a8', roadEdge: '#d9dccd', rail: '#cfcfd8', runway: '#dcdfe8', border: '#a69bd0',
    house: '#e2dfd6', towerLow: '#fbf7ee', towerMid: '#ece4fa', towerHigh: '#cfc2f5',
    text: '#2a2740', textSoft: '#5f5b7a', halo: '#ffffff', waterText: '#3f86b8',
    sky: '#8ec9ff', horizon: '#dff1ff', fog: '#ffffff', lightColor: '#ffffff', lightIntensity: 0.5,
  },
};

const SOURCE = 'betterish';
const BOLD = ['Noto Sans Bold'];
const REGULAR = ['Noto Sans Regular'];

/** The first label layer. Things that should sit under the names go before it. */
export const FIRST_LABEL = 'water-name';

const width = (at: [number, number][]): unknown => ['interpolate', ['exponential', 1.5], ['zoom'], ...at.flat()];

function layers(c: Palette): LayerSpecification[] {
  const road = (id: string, classes: string[], minzoom: number, color: string, w: [number, number][], edge = false): LayerSpecification => ({
    id, type: 'line', source: SOURCE, 'source-layer': 'transportation', minzoom,
    filter: ['all', ['match', ['get', 'class'], classes, true, false], ['!=', ['get', 'brunnel'], 'tunnel']],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': width(edge ? w.map(([z, v]) => [z, v + 2] as [number, number]) : w) as never },
  });
  const BIG = ['motorway', 'trunk'];
  const MAIN = ['primary', 'secondary'];
  const MID = ['tertiary'];
  const SMALL = ['minor', 'service', 'track'];
  const place = (id: string, classes: string[], minzoom: number, maxzoom: number, size: unknown, color: string, extra: Record<string, unknown> = {}): LayerSpecification => ({
    id, type: 'symbol', source: SOURCE, 'source-layer': 'place', minzoom, maxzoom,
    filter: ['match', ['get', 'class'], classes, true, false],
    layout: { 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']], 'text-font': BOLD, 'text-size': size as never, 'text-max-width': 8, 'text-padding': 6, ...extra },
    paint: { 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.6 },
  });

  return [
    { id: 'land', type: 'background', paint: { 'background-color': ['interpolate', ['linear'], ['zoom'], 3, c.farLand, 6.5, c.land] } },
    { id: 'built', type: 'fill', source: SOURCE, 'source-layer': 'landuse', minzoom: 9, filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'retail'], true, false], paint: { 'fill-color': c.built } },
    { id: 'cover-sand', type: 'fill', source: SOURCE, 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'sand'], paint: { 'fill-color': c.sand, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 8, 0.7] } },
    { id: 'cover-ice', type: 'fill', source: SOURCE, 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'ice'], paint: { 'fill-color': c.ice, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.5, 8, 0.8] } },
    { id: 'cover-green', type: 'fill', source: SOURCE, 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['grass', 'farmland', 'wetland'], true, false], paint: { 'fill-color': c.green, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 9, 0.8] } },
    { id: 'cover-wood', type: 'fill', source: SOURCE, 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-color': c.wood, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 9, 0.85] } },
    { id: 'park', type: 'fill', source: SOURCE, 'source-layer': 'park', paint: { 'fill-color': c.green, 'fill-opacity': 0.9 } },
    { id: 'pitch', type: 'fill', source: SOURCE, 'source-layer': 'landuse', minzoom: 12, filter: ['match', ['get', 'class'], ['pitch', 'playground', 'cemetery', 'stadium', 'garden'], true, false], paint: { 'fill-color': c.green } },
    { id: 'water', type: 'fill', source: SOURCE, 'source-layer': 'water', paint: { 'fill-color': ['interpolate', ['linear'], ['zoom'], 3, c.farWater, 6.5, c.water] } },
    { id: 'river', type: 'line', source: SOURCE, 'source-layer': 'waterway', minzoom: 8, layout: { 'line-cap': 'round' }, paint: { 'line-color': c.water, 'line-width': width([[8, 0.6], [14, 3], [18, 10]]) as never } },
    { id: 'runway', type: 'line', source: SOURCE, 'source-layer': 'aeroway', minzoom: 10, filter: ['match', ['get', 'class'], ['runway', 'taxiway'], true, false], paint: { 'line-color': c.runway, 'line-width': width([[10, 1], [14, 8], [18, 40]]) as never } },
    { id: 'border-state', type: 'line', source: SOURCE, 'source-layer': 'boundary', minzoom: 4, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': c.border, 'line-opacity': 0.35, 'line-dasharray': [3, 2], 'line-width': 0.8 } },
    { id: 'border-country', type: 'line', source: SOURCE, 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], layout: { 'line-join': 'round' }, paint: { 'line-color': c.border, 'line-opacity': 0.75, 'line-width': width([[1, 0.5], [6, 1.4], [12, 2.5]]) as never } },

    road('road-small-edge', SMALL, 14, c.roadEdge, [[14, 1], [16, 5], [18, 16]], true),
    road('road-mid-edge', MID, 12, c.roadEdge, [[12, 1], [14, 3.5], [18, 20]], true),
    road('road-main-edge', MAIN, 9, c.roadEdge, [[9, 0.8], [13, 3.5], [18, 26]], true),
    road('road-big-edge', BIG, 6, c.roadEdge, [[6, 0.9], [12, 3.5], [18, 30]], true),
    { id: 'path', type: 'line', source: SOURCE, 'source-layer': 'transportation', minzoom: 15, filter: ['==', ['get', 'class'], 'path'], paint: { 'line-color': c.road, 'line-width': 1.2, 'line-dasharray': [2, 2], 'line-opacity': 0.8 } },
    road('road-small', SMALL, 13, c.road, [[13, 0.5], [16, 5], [18, 16]]),
    road('road-mid', MID, 11, c.road, [[11, 0.6], [14, 3.5], [18, 20]]),
    road('road-main', MAIN, 7, c.road, [[7, 0.5], [13, 3.5], [18, 26]]),
    road('road-big', BIG, 5, c.roadBig, [[5, 0.6], [12, 3.5], [18, 30]]),
    { id: 'rail', type: 'line', source: SOURCE, 'source-layer': 'transportation', minzoom: 11, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': c.rail, 'line-width': width([[11, 0.5], [16, 2]]) as never, 'line-dasharray': [4, 2] } },

    { id: 'house', type: 'fill', source: SOURCE, 'source-layer': 'building', minzoom: 13, maxzoom: 15, paint: { 'fill-color': c.house, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 14, 0.9, 15, 0] } },
    {
      id: 'tower', type: 'fill-extrusion', source: SOURCE, 'source-layer': 'building', minzoom: 14,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, c.towerLow, 60, c.towerMid, 300, c.towerHigh],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_height'], 6]],
        'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, ['coalesce', ['get', 'render_min_height'], 0]],
        'fill-extrusion-opacity': 0.94,
        'fill-extrusion-vertical-gradient': true,
      },
    },

    { id: FIRST_LABEL, type: 'symbol', source: SOURCE, 'source-layer': 'water_name', minzoom: 2, filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']], 'text-font': REGULAR, 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 8, 15], 'text-letter-spacing': 0.12, 'text-max-width': 6 }, paint: { 'text-color': c.waterText, 'text-halo-color': c.water, 'text-halo-width': 1 } },
    { id: 'road-name', type: 'symbol', source: SOURCE, 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']], 'text-font': REGULAR, 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 14], 'symbol-spacing': 320 }, paint: { 'text-color': c.textSoft, 'text-halo-color': c.halo, 'text-halo-width': 1.4 } },
    place('place-hood', ['suburb', 'neighbourhood', 'quarter'], 11, 17, ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 15], c.textSoft, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.14 }),
    place('place-village', ['village', 'hamlet'], 10, 16, ['interpolate', ['linear'], ['zoom'], 10, 11, 15, 14], c.textSoft),
    place('place-town', ['town'], 7, 15, ['interpolate', ['linear'], ['zoom'], 7, 11, 14, 17], c.text),
    place('place-city', ['city'], 3, 14, ['interpolate', ['linear'], ['zoom'], 3, 11, 8, 17, 13, 24], c.text, { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20] }),
    place('place-state', ['state', 'province'], 4, 8, ['interpolate', ['linear'], ['zoom'], 4, 10, 7, 13], c.textSoft, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.16 }),
    place('place-country', ['country'], 1, 7, ['interpolate', ['linear'], ['zoom'], 1, 11, 6, 20], c.text, { 'symbol-sort-key': ['coalesce', ['get', 'rank'], 20], 'text-letter-spacing': 0.06 }),
  ];
}

/**
 * The whole style. `globe` is for the web map, which can wrap the world round a sphere and
 * draw air around it. The phone's map engine cannot yet, so the phone draws its own globe.
 */
export function mapStyle(look: MapLook, opts: { globe?: boolean } = {}): StyleSpecification {
  const c = MAP_LOOKS[look];
  const style: StyleSpecification = {
    version: 8,
    name: `Betterish ${look}`,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { [SOURCE]: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap, OpenFreeMap' } },
    light: { anchor: 'viewport', color: c.lightColor, intensity: c.lightIntensity, position: [1.4, 215, 40] },
    layers: layers(c),
  };
  if (opts.globe) {
    style.projection = { type: 'globe' };
    style.sky = {
      'sky-color': c.sky, 'horizon-color': c.horizon, 'fog-color': c.fog, 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.4,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4.5, 0.9, 7, 0],
    };
  }
  return style;
}

/** The glow under your people on the street map: teal at the edge, through green and yellow to red. */
export const HEAT_PAINT = {
  'heatmap-weight': ['coalesce', ['get', 'w'], 1],
  'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 1, 2.6, 6, 2, 12, 1.6],
  'heatmap-radius': ['interpolate', ['exponential', 1.6], ['zoom'], 1, 22, 6, 40, 10, 70, 14, 130],
  'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.8, 11, 0.6, 14.5, 0],
  'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(26,217,184,0)', 0.15, 'rgba(26,217,184,0.55)', 0.4, 'rgba(140,235,64,0.8)', 0.65, 'rgba(255,219,31,0.9)', 1, 'rgba(255,56,26,0.95)'],
} as const;

/** The lines from you to your people: a soft glow with a bright thread in it. Gone once you are down among streets. */
export const ARC_GLOW = { 'line-color': '#ff8fc0', 'line-width': 7, 'line-blur': 6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 8, 0] };
export const ARC_LINE = { 'line-color': '#ffe9f3', 'line-width': 1.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0.95, 8, 0] };
