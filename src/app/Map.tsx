import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';

import { firstName } from '@/features/squad/logic';
import { SPANS, useSquad } from '@/features/squad/store';
import { back } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Icon, Seg, T, TabBar } from '@/ui';

/**
 * Artboard: design/screens/Map.dc.html ("Where y’all at").
 * The map is the artboard's drawing (no tile provider yet). Your own place comes
 * from expo-location. Family dots are seed data: live sharing needs the sync backend.
 */

const W = 390;
const H = 763;
/** Dot spots on the drawing, as on the artboard (left/top of an 80-wide label column). */
const SPOTS: Record<string, { x: number; y: number }> = { you: { x: 62, y: 176 }, papa: { x: 272, y: 236 }, asha: { x: 166, y: 330 } };
const EXTRA = [{ x: 250, y: 120 }, { x: 40, y: 300 }, { x: 300, y: 330 }];

function names(list: string[]) {
  if (list.length <= 1) return list[0] ?? 'Nobody';
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
}

function Dot({ x, y, scale, ox, oy, letter, label, sub, you }: { x: number; y: number; scale: number; ox: number; oy: number; letter: string; label: string; sub?: string; you?: boolean }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={{ position: 'absolute', left: ox + x * scale, top: oy + y * scale, width: 80, alignItems: 'center', gap: 4 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: c.card, backgroundColor: you ? c.tint : c.ink, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
        <T size={16} lh={20} w={600} color={you ? '#1d1d1f' : c.onink}>{letter}</T>
      </View>
      <T size={13} lh={18} w={600} center>{label}</T>
      {sub ? <T size={13} lh={18} color="sub" center>{sub}</T> : null}
    </View>
  );
}

export default function MapScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const people = useSquad((s) => s.people);
  const share = useSquad((s) => s.share);
  const { setSpan, startShare, stopShare } = useSquad.getState();
  const [box, setBox] = useState({ w: W, h: H });
  const [place, setPlace] = useState<string>();

  const sharers = people.filter((p) => p.sharing);
  const on = share.on && (share.until ?? 0) > Date.now();

  // Sharing stops by itself when the time runs out.
  useEffect(() => {
    if (!share.on || !share.until) return;
    const left = share.until - Date.now();
    if (left <= 0) return void stopShare();
    const t = setTimeout(stopShare, Math.min(left, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [share.on, share.until, stopShare]);

  // Your own spot, from the phone.
  useEffect(() => {
    let live = true;
    (async () => {
      const perm = await Location.requestForegroundPermissionsAsync().catch(() => null);
      if (!perm?.granted) return;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null);
      if (!pos || !live) return;
      const { latitude, longitude } = pos.coords;
      try {
        const [a] = await Location.reverseGeocodeAsync({ latitude, longitude });
        const label = a?.district ?? a?.subregion ?? a?.city;
        if (live && label) return setPlace(label);
      } catch {
        // reverse geocoding is not available everywhere (web)
      }
      if (live) setPlace(`${latitude.toFixed(3)}, ${longitude.toFixed(3)}`);
    })();
    return () => { live = false; };
  }, []);

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  // Same fit as the SVG's "xMidYMin slice": fill the screen, crop the sides or bottom.
  const scale = Math.max(box.w / W, box.h / H);
  const ox = (box.w - W * scale) / 2;
  const oy = 0;

  const status = on ? `${names([...sharers].reverse().map((p) => firstName(p.name)))} see you for ${share.span}.` : 'Ghost mode. Nobody sees you.';

  return (
    <View style={{ flex: 1, backgroundColor: c.land }} onLayout={onLayout}>
      <T accessibilityRole="header" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}>Where y’all at</T>
      <Svg width={box.w} height={box.h} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMin slice" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d="M-10 470C70 420 130 500 220 455S340 380 400 410V770H-10z" fill={c.sea} />
        <Path d="M214 96q70-26 128 10t34 92-96 36-82-62 16-76z" fill={c.park} />
        <G fill="none" stroke={c.road} strokeLinecap="round">
          <G strokeWidth={12}><Path d="M-10 196C110 170 190 290 400 270M92-10C120 150 70 270 128 440" /></G>
          <G strokeWidth={6}><Path d="M-10 90L400 60M-10 320C100 300 220 360 400 340M196-10C190 120 230 260 214 440M310-10C300 160 340 250 318 390M20-10L34 430M-10 250L130 262M128 130L310 150" /></G>
        </G>
      </Svg>

      <Dot {...SPOTS.you} scale={scale} ox={ox} oy={oy} letter="Y" label="You" sub={place} you />
      {sharers.map((p, i) => {
        const spot = SPOTS[p.id] ?? EXTRA[i % EXTRA.length];
        return <Dot key={p.id} {...spot} scale={scale} ox={ox} oy={oy} letter={p.name.trim()[0]?.toUpperCase() ?? '?'} label={firstName(p.name)} />;
      })}

      <Pressable onPress={() => back('People')} accessibilityRole="link" accessibilityLabel="Back to People"
        style={{ position: 'absolute', left: 16, top: insets.top + 20, width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
        <Icon name="back" size={24} />
      </Pressable>

      {/* Sits above the floating tab bar so its button stays tappable. */}
      <View style={{ position: 'absolute', left: 8, right: 8, bottom: 92 + Math.max(0, insets.bottom - 12), backgroundColor: c.card, borderRadius: 30, paddingTop: 20, paddingHorizontal: 16, paddingBottom: 16, gap: 14, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 30, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}>
        <View style={{ paddingHorizontal: 4 }}>
          <T size={22} lh={28} w={700} title em={-0.01}>Share my location</T>
          <T size={15} lh={20} color="sub">{status}</T>
        </View>
        <Seg options={SPANS} value={share.span} onChange={setSpan} />
        <Btn label={on ? 'Go ghost' : 'Start sharing'} onPress={on ? stopShare : startShare} />
      </View>

      <TabBar active="people" />
    </View>
  );
}
