import { Camera, Map, Marker, type CameraRef, type ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { HERO } from '@/theme';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, type NativeSyntheticEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { T } from '@/ui';

import type { LiveMapProps } from './LiveMap';
import { stepToward, type Spot } from './logic';

export type { LiveMapProps, LiveMapRef } from './LiveMap';

/** Free OpenStreetMap vector tiles from OpenFreeMap. No key, no bill. */
const STYLE = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' } as const;

/** Your dot: a tomato core with a ring that breathes out, like a ride app. */
function MeDot() {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!reduce) p.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - p.value), transform: [{ scale: 0.4 + p.value * 1.6 }] }));
  return (
    <View style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: HERO.pop }, ring]} />
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: HERO.pop, borderWidth: 3, borderColor: '#fbf8f1', elevation: 4 }} />
    </View>
  );
}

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

export function LiveMap({ ref, start, me, saved, dark, onMoveStart, onSettle }: LiveMapProps) {
  const cam = useRef<CameraRef>(null);
  const first = useRef(start).current;
  const dot = useGlide(me);

  useImperativeHandle(ref, () => ({
    flyTo: (s, zoom) => cam.current?.flyTo({ center: [s.lng, s.lat], ...(zoom ? { zoom } : {}), duration: 900 }),
  }), []);

  const will = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => { if (e.nativeEvent.userInteraction) onMoveStart(); };
  const did = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    const [lng, lat] = e.nativeEvent.center;
    onSettle({ lat, lng }, e.nativeEvent.zoom, e.nativeEvent.userInteraction);
  };

  return (
    <Map testID="live-map" style={{ flex: 1 }} mapStyle={dark ? STYLE.dark : STYLE.light} touchPitch={false} compass={false} logo={false}
      attribution attributionPosition={{ bottom: 8, left: 8 }} onRegionWillChange={will} onRegionDidChange={did}>
      <Camera ref={cam} initialViewState={{ center: [first.lng, first.lat], zoom: first.zoom }} minZoom={2} maxZoom={19} />
      {saved.map((p) => (
        <Marker key={p.id} id={p.id} lngLat={[p.lng, p.lat]} anchor="bottom">
          <View style={{ alignItems: 'center' }}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: '#17140f', borderWidth: 1.5, borderColor: '#fbf8f1' }}>
              <T size={13} lh={17} w={700} color="#fbf8f1">{p.label}</T>
            </View>
            <View style={{ width: 2, height: 10, backgroundColor: '#17140f' }} />
          </View>
        </Marker>
      ))}
      {dot ? <Marker id="me" lngLat={[dot.lng, dot.lat]} anchor="center"><MeDot /></Marker> : null}
    </Map>
  );
}
