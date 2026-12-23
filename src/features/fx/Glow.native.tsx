import { Blur, Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { HERO } from '@/theme';
import { useFocused } from '@/ui/focus';
import { motes, type Mote } from './glow-shape';

const HUES = [HERO.butter, HERO.pop, HERO.rose] as const;

function Speck({ m, t, lit }: { m: Mote; t: ReturnType<typeof useSharedValue<number>>; lit: boolean }) {
  const cy = useDerivedValue(() => m.y - Math.sin(((t.value * 1000 + m.delay) / m.period) * Math.PI * 2) * 14);
  const o = useDerivedValue(() => (0.25 + 0.35 * (0.5 + 0.5 * Math.sin(((t.value * 1000 + m.delay) / m.period) * Math.PI * 2))) * (lit ? 1.4 : 1));
  return <Circle cx={m.x} cy={cy} r={m.r * (lit ? 1.4 : 1)} color={HUES[m.hue]} opacity={o} />;
}

/** A slow glow of drifting particles behind the statement. Brighter once the session is done. No motion when the phone asks for none. */
export function Glow({ seed = 'glow', height = 120, lit = false, style }: { seed?: string; height?: number; lit?: boolean; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const w = box.w;
  const h = box.h || height;
  const on = useFocused();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce || !on) return undefined;
    t.value = withRepeat(withTiming(60, { duration: 60000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [reduce, on, t]);
  return (
    <View testID="glow" accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" onLayout={(e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })} style={[{ height }, style]}>
      {w > 0 ? (
        <Canvas style={{ width: w, height: h }}>
          <Group><Blur blur={5} />
            {motes(18, seed, w, h).map((m, i) => <Speck key={i} m={m} t={t} lit={lit} />)}
          </Group>
        </Canvas>
      ) : null}
    </View>
  );
}
