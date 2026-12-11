import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { GoalArc } from '@/features/fx/GoalArc';
import { Rise } from '@/features/fx/motion';
import { useTheme } from '@/theme';
import { T } from '@/ui';

/** One goal as a chunky gauge with milestone ticks, the numbers beside it and a dry caption. The row opens the goal. `action` is the +1 button. */
export function GoalRow({ index, title, value, sub, caption, pct, behind, label, onPress, action }: {
  index: number; title: string; value: string; sub?: string; caption: string; pct: number; behind: boolean; label: string; onPress: () => void; action?: ReactNode;
}) {
  const { c } = useTheme();
  const whole = Math.round(pct);
  return (
    <Rise index={index}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
          style={({ pressed }) => ({ flex: 1, minHeight: 88, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.6 : 1 })}>
          <View style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }}>
            <GoalArc pct={pct} size={72} color={behind ? c.ink : c.tint} play={whole} />
            <View style={{ position: 'absolute' }}><T title size={17} lh={22} w={700}>{`${whole}%`}</T></View>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={600} lh={22}>{title}</T>
            <T lh={20} color="sub">{value}</T>
            {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
            <T size={14} lh={19} w={600} color={behind ? 'ink' : 'tint'}>{caption}</T>
          </View>
        </Pressable>
        {action}
      </View>
    </Rise>
  );
}
