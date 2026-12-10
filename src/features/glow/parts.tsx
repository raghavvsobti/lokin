/**
 * Small building blocks the Glow screens share that the kit does not have:
 * rows whose right-hand value is editable, a soft pill button, a stat grid,
 * a square checkbox and haptic helpers.
 */
import { useEffect, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { haptic } from '@/lib/haptics';

import { F, useTheme } from '@/theme';
import { Icon, T } from '@/ui';

export const tapHaptic = (): void => haptic.tap();
export const doneHaptic = (): void => haptic.success();

/** While `active`, the Android back button calls `onBlock` instead of leaving. */
export function useBackGuard(active: boolean, onBlock: () => void): void {
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBlock();
      return true;
    });
    return () => sub.remove();
  }, [active, onBlock]);
}

/**
 * A group row (canvas `group()` row) whose right-hand value is a text input
 * styled exactly like the static value: 15px, sub color, right aligned, max 55%.
 */
export function EditRow({ lead, title, sub, value, onChangeText, placeholder, prefix, suffix, keyboardType, first, onBlur }: {
  lead?: ReactNode;
  title: string;
  sub?: string;
  value: string;
  onChangeText: (s: string) => void;
  placeholder?: string;
  prefix?: string;
  suffix?: string;
  keyboardType?: KeyboardTypeOptions;
  first?: boolean;
  onBlur?: () => void;
}) {
  const { c } = useTheme();
  return (
    <View style={{ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      {lead}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{title}</T>
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      <View style={{ maxWidth: '55%', flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
        {prefix && value ? <T size={15} lh={20} color="sub" style={{ marginRight: 2 }}>{prefix.trim()}</T> : null}
        <TextInput value={value} onChangeText={onChangeText} onBlur={onBlur} placeholder={placeholder} placeholderTextColor={c.sub} keyboardType={keyboardType}
          accessibilityLabel={title} multiline={!keyboardType} numberOfLines={1}
          style={{ flexShrink: 1, minWidth: 36, width: Math.max(36, Math.ceil((value || placeholder || '').length * 8.4) + 4), minHeight: 34, paddingVertical: 6, fontFamily: F.regular, fontSize: 15, lineHeight: 20, color: c.sub, textAlign: 'right' }} />
        {suffix && value ? <T size={15} lh={20} color="sub" style={{ marginLeft: 4 }}>{suffix.trim()}</T> : null}
      </View>
    </View>
  );
}

/** Soft 44 pill used inside rows (Take, Add). 15/600 on fill. */
export function SoftBtn({ label, onPress, a11y }: { label: string; onPress: () => void; a11y?: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label}
      style={({ pressed }) => ({ minHeight: 44, minWidth: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={15} w={600}>{label}</T>
    </Pressable>
  );
}

/** Three big numbers with a label under each. Canvas stat card. */
export function Stats({ items }: { items: { value: string; label: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 16 }}>
      {items.map((s) => (
        <View key={s.label} style={{ flex: 1, minWidth: 0 }}>
          <T size={26} lh={32} w={700} title em={-0.02}>{s.value}</T>
          <T size={14} lh={19} color="sub">{s.label}</T>
        </View>
      ))}
    </View>
  );
}

/** 22px square checkbox with an ink accent, as the canvas `<input type=checkbox>`. */
export function SquareCheck({ on }: { on: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: on ? c.ink : c.sub, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Icon name="check" size={16} color={c.onink} sw={2.6} /> : null}
    </View>
  );
}

/** A row you tap to cycle through values. Looks like a static group row. */
export function CycleRow({ title, sub, value, onPress, first }: { title: string; sub?: string; value: string; onPress: () => void; first?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${value}`} accessibilityHint="Tap to change"
      style={({ pressed }) => ({ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{title}</T>
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      <T size={15} lh={20} color="sub" style={{ maxWidth: '55%', textAlign: 'right' }}>{value}</T>
    </Pressable>
  );
}

/** Plain card body for rows built by hand (canvas group padding 2 16). */
export function RowsCard({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 2 }}>{children}</View>;
}

/** Small dark label on a photo or video tile ('Before', 'Looping demo'). */
export function TileTag({ label, side = 'left', inset = 10 }: { label: string; side?: 'left' | 'right'; inset?: number }) {
  return (
    <View style={{ position: 'absolute', bottom: inset, [side]: inset, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)' }}>
      <T size={13} lh={20} color="#ffffff">{label}</T>
    </View>
  );
}

/** Line icons drawn on the Glow artboards that are not in the shared set. */
export const GLOW_ICONS = {
  pill: '<rect x="2.500" y="8" width="19" height="8" rx="4"/><path d="M12 8v8"/>',
  cup: '<path d="M5 8h12v6a6 6 0 01-12 0zM17 10h1.500a2.500 2.500 0 010 5H17M8 2.500c-.5 1 .5 1.500 0 3M12 2.500c-.5 1 .5 1.500 0 3"/>',
  scissors: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="18" r="2.500"/><path d="M7.800 16.200L18 4M16.200 16.200L6 4"/>',
  dumbbell: '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>',
  pulse: '<path d="M3 13h4l2.500-7 4 12 2.500-5h5"/>',
  thermo: '<path d="M10 14V6a2.500 2.500 0 015 0v8a4.500 4.500 0 11-5 0z"/>',
  cross: '<path d="M9.500 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>',
  book: '<path d="M12 6.500C9.500 4.800 6 4.500 3 5v14c3-.5 6.500-.2 9 1.500 2.500-1.700 6-2 9-1.500V5c-3-.5-6.500-.2-9 1.500zM12 6.500v14"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>',
  bars: '<path d="M5 20v-7M12 20V5M19 20v-10"/>',
  bag: '<path d="M5 8h14l1 12.500H4zM8.500 8a3.500 3.500 0 017 0"/>',
  bell: '<path d="M6 16.500c1.500-1.500 1-7.500 2-9.500a4.500 4.500 0 018 0c1 2 .5 8 2 9.500zM10 19.500a2 2 0 004 0"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  tick: '<path d="M6 12.500l4 4 8-9"/>',
} as const;
