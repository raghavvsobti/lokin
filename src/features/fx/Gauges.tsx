import { View } from 'react-native';

import { useTheme } from '@/theme';
import { T } from '@/ui';
import { barHeight, clamp01, type DayState } from './gauge-shape';

/**
 * Web and tests: plain View versions of the fill gauges. Native draws them with Skia and a spring (Gauges.native.tsx).
 * `pct` is 0..1 everywhere.
 */

export type VesselProps = { kind: 'cup' | 'page'; pct: number; color: string; size?: number; label?: string; track?: string };

export function Vessel({ kind, pct, color, size = 64, label, track }: VesselProps) {
  const { c } = useTheme();
  const w = kind === 'cup' ? size : Math.round(size * 0.78);
  const p = clamp01(pct);
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'progressbar' : undefined}
      style={{ width: w, height: size, borderRadius: kind === 'cup' ? 14 : 8, overflow: 'hidden', backgroundColor: track ?? c.fill, justifyContent: 'flex-end' }}>
      <View style={{ height: size * p, backgroundColor: color }} />
    </View>
  );
}

export type DrainProps = { pct: number; color: string; height?: number; label?: string; track?: string };

/** A capsule that drains from the right. `pct` is what is left. */
export function Drain({ pct, color, height = 12, label, track }: DrainProps) {
  const { c } = useTheme();
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'progressbar' : undefined}
      style={{ height, borderRadius: height / 2, backgroundColor: track ?? c.fill, overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.round(clamp01(pct) * 100)}%`, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export type WeekBarsProps = { days: { label: string; state: DayState; today?: boolean }[]; color: string; height?: number };

/** Seven chunky bars, one per day. Done days stand tall. */
export function WeekBars({ days, color, height = 56 }: WeekBarsProps) {
  const { c } = useTheme();
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
      {days.map((d, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View style={{ height, width: '100%', justifyContent: 'flex-end' }}>
            <View style={{ height: barHeight(d.state, height), borderRadius: 8, backgroundColor: d.state === 'done' ? color : c.fill }} />
          </View>
          <T size={13} lh={16} w={d.today ? 700 : 400} color={d.today ? 'ink' : 'sub'}>{d.label}</T>
        </View>
      ))}
    </View>
  );
}
