import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';
import { T } from '@/ui';

/** The 54-high main button used on the sign-in and setup screens (radius 27). */
export function BigBtn({ label, onPress, kind = 'p', icon, disabled }: { label: string; onPress: () => void; kind?: 'p' | 's'; icon?: ReactNode; disabled?: boolean }) {
  const { c } = useTheme();
  const bg = kind === 'p' ? c.ink : c.fill;
  const fg = kind === 'p' ? c.onink : c.ink;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }}
      style={({ pressed }) => ({ minHeight: 54, borderRadius: 27, backgroundColor: bg, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, opacity: disabled ? 0.5 : pressed ? 0.75 : 1 })}>
      {icon}
      <T w={600} color={fg} center>{label}</T>
    </Pressable>
  );
}

/** Pinned footer under a scrolling body: canvas padding 12 16 36. */
export function Footer({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={{ paddingTop: 12, paddingHorizontal: 16, paddingBottom: Math.max(36, insets.bottom + 16) }}>{children}</View>;
}
