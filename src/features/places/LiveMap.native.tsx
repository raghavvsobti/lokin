'use no memo';
import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef, type ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { View, type NativeSyntheticEvent } from 'react-native';
import { Easing, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { T } from '@/ui';

import { Globe } from './Globe';
import { arcLines, DIVE_AT, EARTH_UNDER, fitGlobe, FLAT_MIN, flatZoomFor, GLOBE_MIN, globeZoomFor, homeZoom, LAT_MAX, lngDelta, pitchFor, RISE_AT, wantsGlobe, wrapLng } from './globe';
import type { LiveMapProps, MapMode } from './LiveMap';
import { stepToward, type Spot } from './logic';
import { ARC_GLOW, ARC_LINE, FIRST_LABEL, HEAT_PAINT, mapStyle } from './map-style';
import { FriendBubble, MeBubble, tipLift } from './Pin';
import { sureIn } from './where';

export type { LiveMapProps, LiveMapRef, MapMode } from './LiveMap';

/** The planet sits this far above the middle, clear of the sheet at the bottom. */
const LIFT = 56;
/** The sheet and search bar take about this much of the box, so the planet is sized for what is left. */
const COVERED = 230;
const PLACES_FROM = 8;
const tilt = (lat: number) => Math.max(-LAT_MAX, Math.min(LAT_MAX, lat));
const OUT = Easing.out(Easing.cubic);

/** The dot glides to each new fix. It never jumps. */
function useGlide(target: Spot | null): Spot | null {
  const [at, setAt] = useState<Spot | null>(target);
  const cur = useRef<Spot | null>(target);
  useEffect(() => {
    if (!target) { cur.current = null; setAt(null); return undefined; }
    if (!cur.current) { cur.current = target; setAt(target); return undefined; }
    let raf = 0;
    const tick = () => {
      const next = stepToward(cur.current!, target, 0.18);
      cur.current = next;
      setAt(next);
      if (next !== target) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return at;
}

/**
 * The phone's map, in two parts that hand over to each other. Far out it is the Earth as a ball
 * in space (`Globe`). Pinch in and the street map takes over underneath: Betterish's own style, the
 * camera leaning back so the buildings stand up. Pinch the streets all the way out and the
 * planet comes back. Both carry the same bubbles and the same warm glow under your people.
 */
export function LiveMap({ ref, start, me, saved, friends, selectedId, onPickFriend, onPickPerson, arcs, meInitial, dark, onMoveStart, onSettle, onMode }: LiveMapProps) {
  const cam = useRef<CameraRef>(null);
  const first = useRef(start).current;
  const dot = useGlide(me);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const sizeRef = useRef(size);

  const opensOnEarth = first.zoom < EARTH_UNDER;
  const [mode, setModeState] = useState<MapMode>(opensOnEarth ? 'earth' : 'streets');
  /** Saved place chips only show once you are close enough for them to mean something. */
  const [near, setNear] = useState(!opensOnEarth && first.zoom >= PLACES_FROM);
  const modeRef = useRef<MapMode>(mode);
  const lat = useSharedValue(tilt(first.lat));
  const lng = useSharedValue(first.lng);
  const zoom = useSharedValue(opensOnEarth ? Math.max(GLOBE_MIN, first.zoom) : DIVE_AT);
  const show = useSharedValue(opensOnEarth ? 1 : 0);
  /** Where the street camera last came to rest. */
  const flat = useRef({ lat: first.lat, lng: first.lng, zoom: Math.max(FLAT_MIN + 0.4, first.zoom), pitch: opensOnEarth ? 0 : pitchFor(first.zoom) });
  /** You leaned the map yourself, so it stops leaning for you until you zoom back out. */
  const leaned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef({ onMoveStart, onSettle, onMode });
  live.current = { onMoveStart, onSettle, onMode };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const setMode = (m: MapMode) => {
    if (modeRef.current === m) return;
    modeRef.current = m;
    setModeState(m);
    live.current.onMode?.(m);
  };
  const later = (fn: () => void, ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  const home = () => { const s = sizeRef.current; return homeZoom(s.w, Math.max(200, s.h - COVERED)); };

  /** Turn the planet to look at a spot, the short way round. */
  const turn = (to: { lat: number; lng: number; zoom: number }, ms: number, delay = 0) => {
    lat.value = withDelay(delay, withTiming(tilt(to.lat), { duration: ms, easing: OUT }));
    lng.value = withDelay(delay, withTiming(lng.value + lngDelta(lng.value, to.lng), { duration: ms, easing: OUT }));
    zoom.value = withDelay(delay, withTiming(to.zoom, { duration: ms, easing: OUT }));
  };

  /** Streets to planet. The street camera pulls up first when it is deep in a city, then the planet fades in and falls away. */
  const rise = (to?: { lat: number; lng: number; zoom: number }) => {
    const from = flat.current;
    const deep = from.zoom > FLAT_MIN + 1.5;
    if (deep) cam.current?.easeTo({ center: [from.lng, from.lat], zoom: FLAT_MIN + 0.2, pitch: 0, bearing: 0, duration: 650 });
    const wait = deep ? 520 : 0;
    lat.value = tilt(from.lat);
    lng.value = from.lng;
    zoom.value = Math.min(DIVE_AT + 0.4, globeZoomFor(deep ? FLAT_MIN + 0.2 : from.zoom, from.lat));
    setMode('earth');
    show.value = withDelay(wait, withTiming(1, { duration: 320 }));
    turn(to ?? { lat: from.lat, lng: from.lng, zoom: home() }, 1100, wait + 120);
  };

  /** Planet to streets: the street camera is put where the planet is looking, the planet fades, and the camera flies on down. */
  const dive = (target?: { at: Spot; zoom: number }) => {
    const c = { lat: lat.value, lng: wrapLng(lng.value) };
    const fz = Math.max(RISE_AT + 0.2, flatZoomFor(zoom.value, c.lat));
    cam.current?.jumpTo({ center: [c.lng, c.lat], zoom: fz, pitch: 0, bearing: 0 });
    flat.current = { ...c, zoom: fz, pitch: 0 };
    leaned.current = false;
    setMode('streets');
    show.value = withDelay(60, withTiming(0, { duration: 380 }));
    const goal = target ?? { at: c, zoom: fz + 1.4 };
    later(() => cam.current?.flyTo({ center: [goal.at.lng, goal.at.lat], zoom: goal.zoom, pitch: pitchFor(goal.zoom), duration: target ? 1900 : 900 }), 90);
  };

  // The planet's gesture is built once, so its callbacks must not change between renders.
  const diveRef = useRef(dive);
  diveRef.current = dive;
  const hands = useRef({
    grab: () => live.current.onMoveStart(),
    rest: (c: Spot) => live.current.onSettle(c, Math.min(FLAT_MIN, flatZoomFor(zoom.value, c.lat)), true),
    dive: () => diveRef.current(),
  }).current;

  useImperativeHandle(ref, () => ({
    flyTo: (s, z) => {
      if (modeRef.current === 'earth') {
        turn({ lat: s.lat, lng: s.lng, zoom: Math.max(zoom.value, DIVE_AT - 0.5) }, 700);
        later(() => dive({ at: s, zoom: z ?? 11 }), 730);
        return;
      }
      if (z) leaned.current = false;
      cam.current?.flyTo({ center: [s.lng, s.lat], ...(z ? { zoom: z, pitch: pitchFor(z) } : {}), duration: 900 });
    },
    fit: (b, padding) => {
      const s = sizeRef.current;
      if (wantsGlobe(b)) {
        const view = fitGlobe([{ lat: b[1], lng: b[0] }, { lat: b[3], lng: b[2] }, { lat: b[1], lng: b[2] }, { lat: b[3], lng: b[0] }], s.w, Math.max(200, s.h - COVERED));
        if (!view) return;
        if (modeRef.current === 'earth') turn(view, 900);
        else rise(view);
        return;
      }
      if (modeRef.current === 'earth') {
        const mid = { lat: (b[1] + b[3]) / 2, lng: (b[0] + b[2]) / 2 };
        turn({ ...mid, zoom: Math.max(zoom.value, DIVE_AT - 0.5) }, 600);
        later(() => {
          cam.current?.jumpTo({ center: [mid.lng, mid.lat], zoom: RISE_AT + 0.3, pitch: 0, bearing: 0 });
          setMode('streets');
          show.value = withTiming(0, { duration: 380 });
          later(() => cam.current?.fitBounds(b, { padding, duration: 1100, easing: 'fly' }), 90);
        }, 630);
        return;
      }
      cam.current?.fitBounds(b, { padding, duration: 1100, easing: 'fly' });
    },
    earth: () => {
      if (modeRef.current === 'earth') turn({ lat: lat.value, lng: lng.value, zoom: home() }, 700);
      else rise();
    },
  // The handlers read everything through refs and shared values.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const will = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    if (modeRef.current === 'streets' && e.nativeEvent.userInteraction) live.current.onMoveStart();
  };
  const did = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    // The street camera also moves while the planet is in front. Those moves are the handover, not the user.
    if (modeRef.current !== 'streets') return;
    const { center: [lngNow, latNow], zoom: z, pitch, userInteraction: byUser } = e.nativeEvent;
    // Only fingers change the lean without the camera being told to. So a new lean after a touch was set by hand.
    if (byUser && Math.abs(pitch - flat.current.pitch) > 3) leaned.current = true;
    if (z < 12) leaned.current = false;
    flat.current = { lat: latNow, lng: lngNow, zoom: z, pitch };
    setNear(z >= PLACES_FROM);
    if (byUser && z <= RISE_AT) { rise(); live.current.onSettle({ lat: latNow, lng: lngNow }, z, true); return; }
    // Zooming in among buildings leans the map back so they stand up. Zooming out lays it flat again.
    const want = pitchFor(z);
    if (byUser && !leaned.current && Math.abs(pitch - want) > 14) {
      flat.current.pitch = want;
      cam.current?.easeTo({ center: [lngNow, latNow], pitch: want, duration: 600 });
    }
    live.current.onSettle({ lat: latNow, lng: lngNow }, z, byUser);
  };

  const style = useMemo(() => mapStyle(dark ? 'night' : 'day'), [dark]);
  const heat = useMemo<GeoJSON.FeatureCollection>(() => ({
    type: 'FeatureCollection',
    features: [...friends.filter(sureIn).map((f) => ({ lat: f.lat, lng: f.lng, w: Math.min(4, sureIn(f)) })), ...(me ? [{ lat: me.lat, lng: me.lng, w: 1 }] : [])].map((s) => ({ type: 'Feature', properties: { w: s.w }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] } })),
  }), [friends, me]);
  const lines = useMemo(() => arcLines(arcs), [arcs]);

  return (
    <View style={{ flex: 1 }} onLayout={(e) => {
      const next = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height };
      const firstLayout = !sizeRef.current.w;
      sizeRef.current = next;
      setSize(next);
      // The first time the box has a size, the planet is fitted to it.
      if (firstLayout && modeRef.current === 'earth') zoom.value = homeZoom(next.w, Math.max(200, next.h - COVERED));
    }}>
      <Map testID="live-map" style={{ flex: 1 }} mapStyle={style} touchPitch compass={false} logo={false}
        attribution attributionPosition={{ bottom: 8, left: 8 }} onRegionWillChange={will} onRegionDidChange={did}>
        <Camera ref={cam} initialViewState={{ center: [first.lng, first.lat], zoom: Math.max(FLAT_MIN + 0.4, first.zoom), pitch: opensOnEarth ? 0 : pitchFor(first.zoom) }} minZoom={FLAT_MIN} maxZoom={19} />
        <GeoJSONSource id="betterish-heat" data={heat}>
          <Layer id="betterish-heat-glow" type="heatmap" beforeId={FIRST_LABEL} paint={HEAT_PAINT as never} />
        </GeoJSONSource>
        <GeoJSONSource id="betterish-arcs" data={lines}>
          <Layer id="betterish-arcs-glow" type="line" maxzoom={8} paint={ARC_GLOW as never} />
          <Layer id="betterish-arcs-line" type="line" maxzoom={8} paint={ARC_LINE as never} />
        </GeoJSONSource>
        {(near ? saved : []).map((p) => (
          <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} anchor="bottom">
            <View style={{ alignItems: 'center' }}>
              <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#17140f', borderWidth: 1.5, borderColor: '#fbf8f1' }}>
                <T size={13} lh={17} w={700} color="#fbf8f1">{p.label}</T>
              </View>
              <View style={{ width: 2, height: 10, backgroundColor: '#17140f' }} />
            </View>
          </Marker>
        ))}
        {friends.map((f) => (
          <Marker key={f.id} id={`friend-${f.id}`} lngLat={[f.lng, f.lat]} anchor="center" offset={[f.offset[0], f.offset[1] + tipLift(f.folk.length)]} selected={!!selectedId && f.ids.includes(selectedId)}>
            <FriendBubble f={f} selectedId={selectedId} onPick={onPickFriend} onPickPerson={onPickPerson} />
          </Marker>
        ))}
        {dot ? <Marker id="me" lngLat={[dot.lng, dot.lat]} anchor="center"><MeBubble initial={meInitial} /></Marker> : null}
      </Map>
      <Globe lat={lat} lng={lng} zoom={zoom} show={show} active={mode === 'earth'} width={size.w} height={size.h} lift={LIFT} dark={dark}
        friends={friends} me={dot} meInitial={meInitial} selectedId={selectedId} onPickFriend={onPickFriend} onPickPerson={onPickPerson} arcs={arcs}
        onGrab={hands.grab} onRest={hands.rest} onDive={hands.dive} />
    </View>
  );
}
