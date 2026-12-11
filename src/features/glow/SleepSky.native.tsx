import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { sleepStars } from './motion';
import type { SleepSkyProps } from './SleepSky';

/** Seven nights as stars along a night arc, no line between them. Bigger star, longer sleep. The last night is a crescent moon. Stars pop in one after another. */
export function SleepSky({ nights, goalMin = 480, label, height = 120 }: SleepSkyProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pop = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    pop.value = reduce ? 1 : withDelay(80, withSpring(1, { damping: 12, stiffness: 70 }));
  }, [reduce, pop]);
  const stars = useMemo(() => sleepStars(nights, goalMin), [nights, goalMin]);
  const [W, setW] = useState(320);
  const pts = stars.map((s, i) => {
    const t = i / Math.max(1, stars.length - 1);
    return { ...s, x: 24 + t * (W - 48), y: height - 22 - Math.sin(t * Math.PI) * (height - 56) };
  });
  return (
    <View accessible accessibilityLabel={label} style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Canvas pointerEvents="none" style={{ flex: 1 }}>
        {pts.map((q, i) => {
          const last = i === pts.length - 1;
          const r = 5 + q.scale * (last ? 15 : 8);
          if (!q.lit) return <Circle key={i} cx={q.x} cy={q.y} r={4} style="stroke" strokeWidth={1.5} color={c.line} />;
          return (
            <Group key={i} opacity={pop}>
              <Circle cx={q.x} cy={q.y} r={r} color={last ? c.tint : c.ink} />
              {last ? <Circle cx={q.x + r * 0.45} cy={q.y - r * 0.2} r={r * 0.85} color={c.card} /> : null}
            </Group>
          );
        })}
      </Canvas>
    </View>
  );
}
