import { type ReactNode } from 'react';
import { Pressable, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';
import { Card, Field, T } from '@/ui';

/**
 * Small parts shared by the Brain screens that the kit does not have.
 */

/** Right-hand editable value inside a Group row: 15px, sub color, right aligned, max 55%. */
export function TrailInput(p: TextInputProps) {
  const { c } = useTheme();
  return <Field size={15} lh={20} {...p} style={{ color: c.sub, textAlign: 'right', minWidth: 80, minHeight: 44, paddingVertical: 12 }} />;
}

/** Three big numbers with a label under each. Canvas stat grid in a card. */
export function Stats({ items }: { items: { n: string | number; t: string }[] }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        {items.map((x) => (
          <View key={x.t} style={{ flex: 1, minWidth: 0 }}>
            <T size={26} lh={32} w={700} title em={-0.02}>{String(x.n)}</T>
            <T size={14} lh={19} color="sub">{x.t}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Bold value used as a row trail ("Start", "Laconic", "2m over"). */
export function Strong({ children, color = 'sub' }: { children: ReactNode; color?: string }) {
  return <T size={15} lh={20} w={600} color={color}>{children}</T>;
}

/** Pill with a label and a small line under it, 62 high. Memory check grades. */
export function GradeBtn({ label, sub, dark, onPress }: { label: string; sub: string; dark?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const fore = dark ? c.onink : c.ink;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${sub}`}
      style={({ pressed }) => ({ flex: 1, minHeight: 62, borderRadius: 24, backgroundColor: dark ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
      <T w={600} lh={22} color={fore} center>{label}</T>
      <T size={14} lh={18} color={fore} center>{sub}</T>
    </Pressable>
  );
}

/** Two-line goal-style progress block: bold title and value, a sub line, a 6px bar. Optional right action. */
export function ProgressItem({ title, value, sub, pct, color, onPress, first, action, label }: {
  title: string; value: string; sub?: string; pct: number; color: string; onPress?: () => void; first?: boolean;
  action?: ReactNode; label?: string;
}) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={label}
        style={({ pressed }) => ({ flex: 1, minWidth: 44, paddingVertical: 10, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 2 }}>
          <T w={600} style={{ flexShrink: 1 }}>{title}</T>
          <T color="sub" style={{ textAlign: 'right', maxWidth: '55%' }}>{value}</T>
        </View>
        {sub ? <T size={14} lh={19} color="sub" style={{ marginBottom: 9 }}>{sub}</T> : null}
        <View style={{ height: 6, borderRadius: 6, backgroundColor: c.fill, overflow: 'hidden' }}>
          <View style={{ height: 6, borderRadius: 6, width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }} />
        </View>
      </Pressable>
      {action}
    </View>
  );
}
