'use no memo';
import 'maplibre-gl/dist/maplibre-gl.css';

import type { GeoJSONSource, Map as GlMap, Marker as GlMarker } from 'maplibre-gl';
import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, T } from '@/ui';

import { arcLines, pitchFor } from './globe';
import type { FriendPin, LiveMapProps, MapMode } from './LiveMap';
import type { Spot } from './logic';
import { ARC_GLOW, ARC_LINE, FIRST_LABEL, HEAT_PAINT, mapStyle } from './map-style';
import { FriendBubble, MeBubble, tipLift } from './Pin';
import { sureIn } from './where';

export type { FriendPin, LiveMapProps, LiveMapRef, MapMode } from './LiveMap';

/** Under this zoom the web map is a globe you can see the edge of. */
const EARTH_BELOW = 4.2;
const HEAT = 'betterish-heat';
const ARCS = 'betterish-arcs';
/** Saved place chips only show once you are close enough for them to mean something. */
const PLACES_FROM = 8;
/** On the globe the planet sits in the part of the box the sheet and search bar leave free. */
const EARTH_PAD = { top: 56, bottom: 200, left: 0, right: 0 };
const NO_PAD = { top: 0, bottom: 0, left: 0, right: 0 };

/** Tiny stars behind the globe, drawn by the browser. */
const SPACE = [
  'radial-gradient(1.2px 1.2px at 12% 18%, #dfe8ff 50%, transparent 51%)', 'radial-gradient(1px 1px at 31% 64%, #dfe8ff 50%, transparent 51%)',
  'radial-gradient(1.6px 1.6px at 47% 9%, #ffffff 50%, transparent 51%)', 'radial-gradient(1px 1px at 58% 82%, #cfd9ff 50%, transparent 51%)',
  'radial-gradient(1.3px 1.3px at 73% 33%, #ffffff 50%, transparent 51%)', 'radial-gradient(1px 1px at 88% 71%, #dfe8ff 50%, transparent 51%)',
  'radial-gradient(1.1px 1.1px at 93% 12%, #cfd9ff 50%, transparent 51%)', 'radial-gradient(1.4px 1.4px at 6% 86%, #ffffff 50%, transparent 51%)',
  'radial-gradient(1px 1px at 22% 41%, #cfd9ff 50%, transparent 51%)', 'radial-gradient(1.2px 1.2px at 66% 57%, #dfe8ff 50%, transparent 51%)',
].join(',');

const heatData = (friends: readonly FriendPin[], me: Spot | null): GeoJSON.FeatureCollection => ({
  type: 'FeatureCollection',
  features: [...friends.filter(sureIn).map((f) => ({ lat: f.lat, lng: f.lng, w: Math.min(4, sureIn(f)) })), ...(me ? [{ lat: me.lat, lng: me.lng, w: 1 }] : [])].map((s) => ({ type: 'Feature', properties: { w: s.w }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })),
});

type Pinned = { el: HTMLDivElement; marker: GlMarker };

/**
 * The web map: MapLibre GL with Betterish's style on a real globe. Zoomed out it is the planet in
 * space, zoomed in it leans back and the buildings stand up. Friends, places and you are
 * ordinary Betterish bubbles, held in place by map markers.
 */
export function LiveMap({ ref, start, me, saved, friends, selectedId, onPickFriend, onPickPerson, arcs, meInitial, dark, onMoveStart, onSettle, onMode }: LiveMapProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const map = useRef<GlMap | null>(null);
  const gl = useRef<typeof import('maplibre-gl') | null>(null);
  const pins = useRef(new Map<string, Pinned>());
  const [ready, setReady] = useState(false);
  /** The browser has no 3D drawing, or the map code did not arrive. */
  const [broken, setBroken] = useState(false);
  const { c } = useTheme();
  const [, redraw] = useState(0);
  const first = useRef({ start, dark }).current;
  const live = useRef({ onMoveStart, onSettle, onMode, friends, me, arcs });
  live.current = { onMoveStart, onSettle, onMode, friends, me, arcs };
  const mode = useRef<MapMode | null>(null);
  /** You leaned the map yourself, so it stops leaning for you until you zoom back out. */
  const leaned = useRef(false);

  useEffect(() => {
    const node = box.current as unknown as HTMLDivElement | null;
    if (!node) return undefined;
    let dead = false;
    node.style.backgroundColor = '#04050c';
    node.style.backgroundImage = SPACE;
    node.style.backgroundSize = '300px 300px';
    const begin = (mod: unknown) => {
      if (dead) return;
      const lib = ((mod as { default?: unknown }).default ?? mod) as typeof import('maplibre-gl');
      gl.current = lib;
      const m = new lib.Map({
        container: node, style: mapStyle(first.dark ? 'night' : 'day', { globe: true }) as never,
        center: [first.start.lng, first.start.lat], zoom: first.start.zoom, pitch: pitchFor(first.start.zoom), maxPitch: 70, minZoom: 0.8, maxZoom: 19,
        attributionControl: { compact: true },
      });
      map.current = m;
      const heat = () => {
        if (m.getSource(HEAT)) return;
        m.addSource(HEAT, { type: 'geojson', data: heatData(live.current.friends, live.current.me) });
        m.addLayer({ id: HEAT, type: 'heatmap', source: HEAT, paint: HEAT_PAINT as never }, FIRST_LABEL);
        m.addSource(ARCS, { type: 'geojson', data: arcLines(live.current.arcs) });
        m.addLayer({ id: `${ARCS}-glow`, type: 'line', source: ARCS, maxzoom: 8, layout: { 'line-cap': 'round' }, paint: ARC_GLOW as never });
        m.addLayer({ id: ARCS, type: 'line', source: ARCS, maxzoom: 8, layout: { 'line-cap': 'round' }, paint: ARC_LINE as never });
      };
      const tell = () => {
        const zoom = m.getZoom();
        const next: MapMode = zoom < EARTH_BELOW ? 'earth' : 'streets';
        for (const [id, p] of pins.current) if (id.startsWith('place-')) p.el.style.display = zoom < PLACES_FROM ? 'none' : '';
        if (next === mode.current) return;
        mode.current = next;
        live.current.onMode?.(next);
      };
      // The planet sits clear of the sheet. Changed only once the map is at rest, so it never cuts a zoom short.
      let padded: MapMode | null = null;
      const pad = (animate: boolean) => {
        if (padded === mode.current || !mode.current) return;
        padded = mode.current;
        const padding = padded === 'earth' ? EARTH_PAD : NO_PAD;
        if (animate) m.easeTo({ padding, duration: 500 });
        else m.setPadding(padding);
      };
      m.on('style.load', heat);
      m.on('load', () => { heat(); tell(); pad(false); setReady(true); });
      m.on('movestart', (e) => { if (e.originalEvent) live.current.onMoveStart(); });
      m.on('pitchstart', (e) => { if (e.originalEvent) leaned.current = true; });
      m.on('zoom', tell);
      m.on('moveend', (e) => {
        const c = m.getCenter();
        const zoom = m.getZoom();
        if (zoom < 12) leaned.current = false;
        // Zooming in among buildings leans the map back, so they stand up. Zooming out lays it flat again.
        const want = pitchFor(zoom);
        if (e.originalEvent && !leaned.current && Math.abs(m.getPitch() - want) > 14) m.easeTo({ pitch: want, duration: 600 });
        live.current.onSettle({ lat: c.lat, lng: c.lng }, zoom, !!e.originalEvent);
        pad(true);
      });
    };
    import('maplibre-gl').then((mod) => {
      try {
        begin(mod);
      } catch {
        if (!dead) setBroken(true);
      }
    }).catch(() => { if (!dead) setBroken(true); });
    return () => {
      dead = true;
      for (const p of pins.current.values()) p.marker.remove();
      pins.current.clear();
      map.current?.remove();
      map.current = null;
    };
  }, [first]);

  useEffect(() => {
    if (ready) map.current?.setStyle(mapStyle(dark ? 'night' : 'day', { globe: true }) as never);
  }, [dark, ready]);

  useEffect(() => {
    if (!ready) return;
    (map.current?.getSource(HEAT) as GeoJSONSource | undefined)?.setData(heatData(friends, me));
  }, [friends, me, ready]);

  useEffect(() => {
    if (!ready) return;
    (map.current?.getSource(ARCS) as GeoJSONSource | undefined)?.setData(arcLines(arcs));
  }, [arcs, ready]);

  useImperativeHandle(ref, () => ({
    flyTo: (s, zoom) => {
      const m = map.current;
      if (!m) return;
      const to = zoom ?? Math.max(m.getZoom(), EARTH_BELOW + 0.5);
      leaned.current = false;
      m.flyTo({ center: [s.lng, s.lat], zoom: to, pitch: pitchFor(to), duration: 1600, essential: true });
    },
    fit: (b, want) => {
      const m = map.current;
      if (!m) return;
      // The map adds the padding it already has to this one, and gives up when nothing is left.
      const has = m.getPadding();
      const padding = { top: Math.max(0, want.top - (has.top ?? 0)), bottom: Math.max(0, want.bottom - (has.bottom ?? 0)), left: want.left, right: want.right };
      m.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding, duration: 1300, pitch: 0, maxZoom: 14, essential: true });
    },
    earth: () => {
      const m = map.current;
      if (m) m.flyTo({ center: m.getCenter(), zoom: 1.15, pitch: 0, bearing: 0, duration: 1800, essential: true });
    },
  }), []);

  /** One marker per id, made once and moved after that. Its box is where React draws the bubble. */
  const want = new Map<string, { at: Spot; offset: [number, number]; anchor: 'center' | 'bottom'; node: ReactNode }>();
  for (const p of saved) {
    want.set(`place-${p.id}`, {
      at: p, offset: [0, 0], anchor: 'bottom',
      node: (
        <View style={{ alignItems: 'center' }}>
          <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#17140f', borderWidth: 1.5, borderColor: '#fbf8f1' }}>
            <T size={13} lh={17} w={700} color="#fbf8f1">{p.label}</T>
          </View>
          <View style={{ width: 2, height: 10, backgroundColor: '#17140f' }} />
        </View>
      ),
    });
  }
  for (const f of friends) {
    want.set(`friend-${f.id}`, { at: f, offset: [f.offset[0], f.offset[1] + tipLift(f.folk.length)], anchor: 'center', node: <FriendBubble f={f} selectedId={selectedId} onPick={onPickFriend} onPickPerson={onPickPerson} /> });
  }
  if (me) want.set('me', { at: me, offset: [0, 0], anchor: 'center', node: <MeBubble initial={meInitial} /> });

  const key = [...want].map(([id, w]) => `${id}:${w.at.lat.toFixed(5)},${w.at.lng.toFixed(5)}:${w.offset.join(',')}`).join('|');
  useEffect(() => {
    const m = map.current;
    const lib = gl.current;
    if (!ready || !m || !lib) return;
    for (const [id, p] of pins.current) {
      if (!want.has(id)) { p.marker.remove(); pins.current.delete(id); }
    }
    for (const [id, w] of want) {
      const have = pins.current.get(id);
      if (have) {
        have.marker.setLngLat([w.at.lng, w.at.lat]).setOffset(w.offset);
        continue;
      }
      const el = document.createElement('div');
      // Bubbles on the far side of the globe hide.
      const marker = new lib.Marker({ element: el, anchor: w.anchor, offset: w.offset, opacityWhenCovered: '0' }).setLngLat([w.at.lng, w.at.lat]).addTo(m);
      if (id === 'me') el.style.zIndex = '3';
      if (id.startsWith('place-') && m.getZoom() < PLACES_FROM) el.style.display = 'none';
      pins.current.set(id, { el, marker });
    }
    redraw((n) => n + 1);
  // `key` names every marker and where it sits.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  return (
    <View ref={box} testID="live-map" style={{ flex: 1 }}>
      {broken ? (
        <View style={{ flex: 1, backgroundColor: c.land, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 }}>
          <Icon name="pin" size={28} color={c.sub} />
          <T size={15} lh={20} color="sub" center>The map could not load in this browser.</T>
        </View>
      ) : null}
      {[...want].map(([id, w]) => { const p = pins.current.get(id); return p ? createPortal(w.node, p.el, id) : null; })}
    </View>
  );
}
