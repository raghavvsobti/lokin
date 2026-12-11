import { Camera, Map, Marker, type CameraRef, type ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View, type NativeSyntheticEvent } from 'react-native';

import { T } from '@/ui';

import type { LiveMapProps } from './LiveMap';
import { stepToward, type Spot } from './logic';
import { FriendBubble, MeBubble, TIP_LIFT } from './Pin';

export type { LiveMapProps, LiveMapRef } from './LiveMap';

/** Free OpenStreetMap vector tiles from OpenFreeMap. No key, no bill. */
const STYLE = { light: 'https://tiles.openfreemap.org/styles/liberty', dark: 'https://tiles.openfreemap.org/styles/dark' } as const;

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

export function LiveMap({ ref, start, me, saved, friends, selectedId, onPickFriend, meInitial, dark, onMoveStart, onSettle }: LiveMapProps) {
  const cam = useRef<CameraRef>(null);
  const first = useRef(start).current;
  const dot = useGlide(me);

  useImperativeHandle(ref, () => ({
    flyTo: (s, zoom) => cam.current?.flyTo({ center: [s.lng, s.lat], ...(zoom ? { zoom } : {}), duration: 900 }),
    fit: (bounds, padding) => cam.current?.fitBounds(bounds, { padding, duration: 1100, easing: 'fly' }),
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
      {friends.map((f) => (
        <Marker key={f.id} id={`friend-${f.id}`} lngLat={[f.lng, f.lat]} anchor="center" offset={[f.offset[0], f.offset[1] + TIP_LIFT]} selected={f.id === selectedId}>
          <FriendBubble f={f} selected={f.id === selectedId} onPress={() => onPickFriend(f.id)} />
        </Marker>
      ))}
      {dot ? <Marker id="me" lngLat={[dot.lng, dot.lat]} anchor="center"><MeBubble initial={meInitial} /></Marker> : null}
    </Map>
  );
}
