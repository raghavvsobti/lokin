import { Canvas, Group, Path, RoundedRect, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { T } from '@/ui';
import { barHeight, clamp01, cupPath, pagePath } from './gauge-shape';
import type { DrainProps, VesselProps, WeekBarsProps } from './Gauges';

export type { DrainProps, VesselProps, WeekBarsProps };

const SPRING = { damping: 14, stiffness: 90, mass: 0.9 };

/** A cup or a page that fills from the bottom with a spring. Holds still when the phone asks for no motion. */
export function Vessel({ kind, pct, color, size = 64, label, track }: VesselProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const w = kind === 'cup' ? size : Math.round(size * 0.78);
  const h = size;
  const p = clamp01(pct);
  const level = useSharedValue(reduce ? p : 0);
  useEffect(() => { level.value = reduce ? p : withDelay(100, withSpring(p, SPRING)); }, [p, reduce, level]);
  const path = useMemo(() => Skia.Path.MakeFromSVGString(kind === 'cup' ? cupPath(w, h) : pagePath(w, h)) ?? Skia.Path.Make(), [kind, w, h]);
  const top = useDerivedValue(() => h - h * level.value);
  const rest = useDerivedValue(() => h * level.value);
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'progressbar' : undefined} style={{ width: w, height: h }}>
      <Canvas pointerEvents="none" style={{ width: w, height: h }}>
        <Path path={path} color={track ?? c.fill} />
        <Group clip={path}>
          <RoundedRect x={0} y={top} width={w} height={rest} r={0} color={color} />
        </Group>
      </Canvas>
    </View>
  );
}

/** A capsule that drains from the right. `pct` is what is left. */
export function Drain({ pct, color, height = 12, label, track }: DrainProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const p = clamp01(pct);
  const left = useSharedValue(reduce ? p : 1);
  useEffect(() => { left.value = reduce ? p : withSpring(p, SPRING); }, [p, reduce, left]);
  const wide = useSharedValue(0);
  const barW = useDerivedValue(() => Math.max(wide.value * left.value, left.value > 0 ? height : 0));
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'progressbar' : undefined} style={{ height }}
      onLayout={(e) => { wide.value = e.nativeEvent.layout.width; }}>
      <Canvas pointerEvents="none" style={{ flex: 1 }}>
        <RoundedRect x={0} y={0} width={wide} height={height} r={height / 2} color={track ?? c.fill} />
        <RoundedRect x={0} y={0} width={barW} height={height} r={height / 2} color={color} />
      </Canvas>
    </View>
  );
}

function Bar({ w, h, state, color, empty, index }: { w: number; h: number; state: WeekBarsProps['days'][number]['state']; color: string; empty: string; index: number }) {
  const reduce = useReducedMotion();
  const to = barHeight(state, h);
  const grown = useSharedValue(reduce ? to : 0);
  useEffect(() => { grown.value = reduce ? to : withDelay(index * 60, withSpring(to, { damping: 11, stiffness: 120, mass: 0.7 })); }, [to, reduce, index, grown]);
  const y = useDerivedValue(() => h - grown.value);
  return <RoundedRect x={0} y={y} width={w} height={grown} r={8} color={state === 'done' ? color : empty} />;
}

/** Seven chunky bars, one per day, that spring up one after another. */
export function WeekBars({ days, color, height = 56 }: WeekBarsProps) {
  const { c } = useTheme();
  const gap = 8;
  const [boxW, setBoxW] = useState(0);
  const w = Math.max(8, (boxW - gap * (days.length - 1)) / days.length);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}>
      <Canvas pointerEvents="none" style={{ height, width: boxW }}>
        {boxW > 0 ? days.map((d, i) => (
          <Group key={i} transform={[{ translateX: i * (w + gap) }]}>
            <Bar w={w} h={height} state={d.state} color={color} empty={c.fill} index={i} />
          </Group>
        )) : null}
      </Canvas>
      <View style={{ flexDirection: 'row', gap, marginTop: 4 }}>
        {days.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            <T size={13} lh={16} w={d.today ? 700 : 400} color={d.today ? 'ink' : 'sub'}>{d.label}</T>
          </View>
        ))}
      </View>
    </View>
  );
}
